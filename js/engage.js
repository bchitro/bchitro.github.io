// Like / Subscribe / View - Firestore rules অনুযায়ী ব্যাচ রাইট
import {db,auth,titleOf} from "./firebase.js";
import {doc,getDoc,getDocs,collection,query,where,limit,writeBatch,serverTimestamp,documentId} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const K={
  video:{likes:"videoLikes",stats:"videoStats",dis:"videoDislikes",f:"videoId",views:"videoViews"},
  short:{likes:"shortLikes",stats:"shortStats",dis:null,f:"shortId",views:"shortViews"}
};
const uid=()=>auth.currentUser?.uid;

export const fmtN=n=>{n=Number(n)||0;if(n>=1e6)return (n/1e6).toFixed(n>=1e7?0:1).replace(/\.0$/,"")+"M";if(n>=1e3)return (n/1e3).toFixed(n>=1e4?0:1).replace(/\.0$/,"")+"K";return String(n)};
export const fmtViews=n=>fmtN(n)+" views";

// পরিসংখ্যান পড়া (rules: শুধু সাইন-ইন করা ইউজার পড়তে পারে)
export async function getStats(coll,ids){
  const out={};ids=[...new Set(ids.filter(Boolean))];
  try{
    for(let i=0;i<ids.length;i+=30){
      const s=await getDocs(query(collection(db,coll),where(documentId(),"in",ids.slice(i,i+30))));
      s.docs.forEach(d=>out[d.id]=d.data());
    }
  }catch(_){}
  return out;
}
const base=(kind,item,over)=>kind==="video"
  ?{title:titleOf(item),channelName:item.channelName||"",views:0,likes:0,watchSeconds:0,...over}
  :{title:titleOf(item),channelName:item.channelName||"",likes:0,views:0,...over};

export async function likeState(kind,id){
  const u=uid();if(!u)return[false,false];const k=K[kind];let liked=false,dis=false;
  try{liked=(await getDoc(doc(db,k.likes,id+"_"+u))).exists()}catch(_){}
  if(k.dis){try{dis=!(await getDocs(query(collection(db,k.dis),where("uid","==",u),where(k.f,"==",id)))).empty}catch(_){}}
  return[liked,dis];
}
export async function myLikedShorts(){
  const u=uid();if(!u)return new Set();
  try{return new Set((await getDocs(query(collection(db,"shortLikes"),where("uid","==",u),limit(500)))).docs.map(d=>d.data().shortId))}catch(_){return new Set()}
}
export async function setLike(kind,item,want){
  const u=uid(),k=K[kind],id=item.id;
  const lref=doc(db,k.likes,id+"_"+u),sref=doc(db,k.stats,id);
  const ss=await getDoc(sref),old=ss.exists()?(Number(ss.data().likes)||0):0;
  const b=writeBatch(db);
  if(want){
    b.set(lref,{uid:u,[k.f]:id});
    if(ss.exists())b.update(sref,{likes:old+1});else b.set(sref,base(kind,item,{likes:1}));
  }else{
    b.delete(lref);
    if(ss.exists()&&old>0)b.update(sref,{likes:old-1});
  }
  await b.commit();
}
export async function setDislike(item,want,wasLiked){
  const u=uid(),k=K.video,id=item.id,b=writeBatch(db);
  const dref=doc(db,k.dis,id+"_"+u);
  if(want){
    b.set(dref,{uid:u,videoId:id});
    if(wasLiked){
      const sref=doc(db,k.stats,id),ss=await getDoc(sref),old=ss.exists()?(Number(ss.data().likes)||0):0;
      b.delete(doc(db,k.likes,id+"_"+u));
      if(ss.exists()&&old>0)b.update(sref,{likes:old-1});
    }
  }else b.delete(dref);
  await b.commit();
}
// প্রতি ইউজার প্রতি ভিডিওতে একবারই ভিউ গোনা হয়
export async function recordView(kind,item){
  const u=uid();if(!u)return false;const k=K[kind],id=item.id;
  try{
    const vref=doc(db,k.views,id+"_"+u);
    if((await getDoc(vref)).exists())return false;
    const sref=doc(db,k.stats,id),ss=await getDoc(sref),b=writeBatch(db);
    b.set(vref,kind==="video"?{uid:u,videoId:id,watchSeconds:0}:{uid:u,shortId:id});
    if(ss.exists())b.update(sref,{views:(Number(ss.data().views)||0)+1});
    else b.set(sref,base(kind,item,{views:1}));
    await b.commit();return true;
  }catch(_){return false}
}
export async function isSubbed(cid){
  const u=uid();if(!u)return false;
  try{return (await getDoc(doc(db,"subscriptions",cid+"_"+u))).exists()}catch(_){return false}
}
export async function setSub(cid,name,want){
  const u=uid(),sub=doc(db,"subscriptions",cid+"_"+u),sref=doc(db,"channelStats",cid);
  const ss=await getDoc(sref),old=ss.exists()?(Number(ss.data().subscribers)||0):0,b=writeBatch(db);
  if(want){
    b.set(sub,{uid:u,channelId:cid,channelName:name,createdAt:serverTimestamp()});
    if(ss.exists())b.update(sref,{subscribers:old+1});else b.set(sref,{channelName:name,subscribers:1});
  }else{
    b.delete(sub);
    if(ss.exists()&&old>0)b.update(sref,{subscribers:old-1});
  }
  await b.commit();
    }
  
