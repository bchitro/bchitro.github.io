// Like / Subscribe / View - Firestore rules ও APK এর ডেটা অনুযায়ী
// APK এর videoStats/shortStats/channelStats ডকুমেন্টের নাম হ্যাশ কোড, তাই আইডি আন্দাজ না করে
// title + channelName (+ uploadTime) মিলিয়ে সেই ডকুমেন্ট খুঁজে নেওয়া হয়।
// ওয়েবসাইট নতুন stats ডকুমেন্ট বানায় না, শুধু অ্যাপের তৈরি ডকুমেন্টে লেখে।
import {db,auth} from "./firebase.js";
import {doc,getDoc,getDocs,collection,query,where,limit,writeBatch} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const K={
  video:{likes:"videoLikes",stats:"videoStats",dis:"videoDislikes",f:"videoId",views:"videoViews"},
  short:{likes:"shortLikes",stats:"shortStats",dis:null,f:"shortId",views:"shortViews"}
};
const uid=()=>auth.currentUser?.uid;
export const fmtN=n=>{n=Number(n)||0;if(n>=1e6)return (n/1e6).toFixed(n>=1e7?0:1).replace(/\.0$/,"")+"M";if(n>=1e3)return (n/1e3).toFixed(n>=1e4?0:1).replace(/\.0$/,"")+"K";return String(n)};
export const fmtViews=n=>fmtN(n)+" views";

const titles=item=>[...new Set([((item.customTitle||"").trim())||item.title,item.title].filter(Boolean))];
function pick(kind,item,list){
  const ts=titles(item),ch=item.channelName||"";
  const c=list.filter(s=>ts.includes(s.title)&&s.channelName===ch);
  if(kind==="video"&&item.uploadTime){const m=c.filter(s=>s.uploadTime===item.uploadTime);if(m.length)return m[0]}
  return c[0]||null;
}
// সব stats একবারে (তালিকার জন্য) - শুধু সাইন-ইন করা ইউজার পড়তে পারে
export async function loadStatsMap(kind){
  const list=[];
  try{(await getDocs(query(collection(db,K[kind].stats),limit(500)))).docs.forEach(d=>list.push({id:d.id,...d.data()}))}catch(_){}
  return item=>pick(kind,item,list);
}
export async function findStat(kind,item){
  for(const t of titles(item)){
    try{
      const s=await getDocs(query(collection(db,K[kind].stats),where("title","==",t),where("channelName","==",item.channelName||""),limit(10)));
      const r=pick(kind,item,s.docs.map(d=>({id:d.id,...d.data()})));if(r)return r;
    }catch(_){}
  }
  return null;
}
export async function findChannelStat(name){
  try{const s=await getDocs(query(collection(db,"channelStats"),where("channelName","==",name),limit(1)));return s.empty?null:{id:s.docs[0].id,...s.docs[0].data()}}catch(_){return null}
}

export async function likeState(kind,statId){
  const u=uid();if(!u||!statId)return[false,false];const k=K[kind];let liked=false,dis=false;
  try{liked=(await getDoc(doc(db,k.likes,statId+"_"+u))).exists()}catch(_){}
  if(k.dis){try{dis=!(await getDocs(query(collection(db,k.dis),where("uid","==",u),where(k.f,"==",statId)))).empty}catch(_){}}
  return[liked,dis];
}
export async function myLikedShorts(){
  const u=uid();if(!u)return new Set();
  try{return new Set((await getDocs(query(collection(db,"shortLikes"),where("uid","==",u),limit(500)))).docs.map(d=>d.data().shortId))}catch(_){return new Set()}
}
export async function setLike(kind,stat,want){
  const u=uid(),k=K[kind],id=stat.id;
  const lref=doc(db,k.likes,id+"_"+u),sref=doc(db,k.stats,id);
  const ss=await getDoc(sref);if(!ss.exists())throw new Error("stats নেই");
  const old=Number(ss.data().likes)||0,b=writeBatch(db);
  if(want){b.set(lref,{uid:u,[k.f]:id});b.update(sref,{likes:old+1})}
  else{b.delete(lref);if(old>0)b.update(sref,{likes:old-1})}
  await b.commit();
}
export async function setDislike(stat,want,wasLiked){
  const u=uid(),k=K.video,id=stat.id,b=writeBatch(db);
  if(want){
    b.set(doc(db,k.dis,id+"_"+u),{uid:u,videoId:id});
    if(wasLiked){
      const sref=doc(db,k.stats,id),ss=await getDoc(sref),old=Number(ss.data()?.likes)||0;
      b.delete(doc(db,k.likes,id+"_"+u));
      if(old>0)b.update(sref,{likes:old-1});
    }
  }else b.delete(doc(db,k.dis,id+"_"+u));
  await b.commit();
}
// প্রতি ইউজার প্রতি ভিডিওতে একবারই ভিউ গোনা হয়
export async function recordView(kind,stat){
  const u=uid();if(!u||!stat)return false;const k=K[kind],id=stat.id;
  try{
    const vref=doc(db,k.views,id+"_"+u);
    if((await getDoc(vref)).exists())return false;
    const sref=doc(db,k.stats,id),ss=await getDoc(sref);if(!ss.exists())return false;
    const b=writeBatch(db);
    b.set(vref,kind==="video"?{uid:u,videoId:id,watchSeconds:0}:{uid:u,shortId:id});
    b.update(sref,{views:(Number(ss.data().views)||0)+1});
    await b.commit();return true;
  }catch(_){return false}
}
export async function isSubbed(cid){
  const u=uid();if(!u||!cid)return false;
  try{return (await getDoc(doc(db,"subscriptions",cid+"_"+u))).exists()}catch(_){return false}
}
export async function setSub(cid,name,want){
  const u=uid(),sub=doc(db,"subscriptions",cid+"_"+u),sref=doc(db,"channelStats",cid);
  const ss=await getDoc(sref);if(!ss.exists())throw new Error("চ্যানেলের তথ্য নেই");
  const old=Number(ss.data().subscribers)||0,b=writeBatch(db);
  if(want){b.set(sub,{uid:u,channelId:cid,channelName:name});b.update(sref,{subscribers:old+1})}
  else{b.delete(sub);if(old>0)b.update(sref,{subscribers:old-1})}
  await b.commit();
}
