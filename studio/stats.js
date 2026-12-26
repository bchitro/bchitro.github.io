// Studio: নিজের ভিডিও/শর্টসের ভিউ, লাইক, কমেন্ট, সাবস্ক্রাইবার (অ্যাপের ডেটার সাথে মেলানো)
import {db} from "../js/firebase.js";
import {collection,query,where,getDocs} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {loadStatsMap,findChannelStat} from "../js/engage.js";
const mine=async(c,uid)=>(await getDocs(query(collection(db,c),where("ownerUid","==",uid)))).docs.map(d=>({id:d.id,...d.data()}));
export async function ownerData(u){
  const [vids,shs]=await Promise.all([mine("videos",u.uid),mine("shorts",u.uid)]);
  const [fv,fs]=await Promise.all([loadStatsMap("video"),loadStatsMap("short")]);
  const items=[...vids.map(v=>({...v,k:"videos"})),...shs.map(v=>({...v,k:"shorts"}))];
  items.forEach(v=>{v.stat=(v.k==="videos"?fv:fs)(v)});
  // কমেন্ট গোনা: ভিডিওর ডকুমেন্ট আইডি আর stats আইডি দুটো দিয়েই খোঁজা হয়
  const ids=[...new Set(items.flatMap(v=>[v.id,v.stat?.id]).filter(Boolean))];
  const cm={};
  try{
    for(let i=0;i<ids.length;i+=30){
      const s=await getDocs(query(collection(db,"comments"),where("videoId","in",ids.slice(i,i+30))));
      s.docs.forEach(d=>{const id=d.data().videoId;cm[id]=(cm[id]||0)+1});
    }
  }catch(_){}
  items.forEach(v=>{
    v.sv=Number(v.stat?.views)||0;v.sl=Number(v.stat?.likes)||0;
    v.sc=(cm[v.id]||0)+(v.stat&&v.stat.id!==v.id?(cm[v.stat.id]||0):0);
  });
  const chName=items.find(v=>v.channelName)?.channelName||u.displayName||"";
  const ch=chName?await findChannelStat(chName):null;
  return {items,subs:ch?Number(ch.subscribers)||0:null,channelName:chName};
}

// নিজের ভিডিও/শর্টসের সব কমেন্ট (রিপ্লাইসহ)
export async function ownerComments(items){
  const ids=[...new Set(items.flatMap(v=>[v.id,v.stat?.id]).filter(Boolean))];
  const out=[];
  for(let i=0;i<ids.length;i+=30){
    const s=await getDocs(query(collection(db,"comments"),where("videoId","in",ids.slice(i,i+30))));
    s.docs.forEach(d=>out.push({id:d.id,...d.data()}));
  }
  return out;
}
