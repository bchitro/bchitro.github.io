import {mountLayout,userReady,gate} from "./layout.js";
import {db,safe} from "./firebase.js";
import {collection,query,where,limit,getDocs} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {publicVideos,statDocs,videoCard} from "./lists.js";
import {loadStatsMap} from "./engage.js";
mountLayout("subs");
const main=document.getElementById("main"),u=await userReady();
if(!u)gate(main,"সাবস্ক্রাইব করা চ্যানেল দেখতে সাইন-ইন করুন");
else{
  main.innerHTML='<div class="msg">Loading...</div>';
  let subs;
  try{subs=(await getDocs(query(collection(db,"subscriptions"),where("uid","==",u.uid),limit(200)))).docs}
  catch(e){main.innerHTML='<div class="msg">লোড করা যায়নি</div>';throw e}
  const suf="_"+u.uid;
  const ids=subs.map(d=>d.id.endsWith(suf)?d.id.slice(0,-suf.length):(d.data().channelId||"")).filter(Boolean);
  const stats=await statDocs("channelStats",ids);
  const names=new Set([...stats.map(s=>s.channelName),...subs.map(d=>d.data().channelName)].filter(Boolean));
  if(!names.size){main.innerHTML='<div class="msg">আপনি এখনো কোনো চ্যানেল সাবস্ক্রাইব করেননি</div>'}
  else{
    const [vids,find]=await Promise.all([publicVideos(),loadStatsMap("video")]);
    const list=vids.filter(v=>names.has(v.channelName)).sort((a,b)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0));
    const chs=[...names].map(n=>{const v=vids.find(x=>x.channelName===n&&x.channelPhoto);return `<a href="channel.html?name=${encodeURIComponent(n)}"><span class="avatar">${v?`<img src="${safe(v.channelPhoto)}" alt="">`:safe(n[0])}</span>${safe(n)}</a>`}).join("");
    main.innerHTML=`<div class="pt">Subscribed</div><div class="chips2">${chs}</div>${list.length?`<div class="video-grid">${list.map(v=>videoCard(v,find)).join("")}</div>`:'<div class="msg">এসব চ্যানেলে এখনো কোনো ভিডিও নেই</div>'}`;
  }
}
