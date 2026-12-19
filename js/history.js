import {mountLayout,userReady} from "./layout.js";
import {db} from "./firebase.js";
import {collection,query,where,limit,getDocs} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {publicVideos,statDocs,matchVideo,videoRow} from "./lists.js";
import {loadStatsMap} from "./engage.js";
mountLayout("history");
const main=document.getElementById("main");
main.innerHTML='<div class="msg">Loading...</div>';
let local=[];try{local=JSON.parse(localStorage.getItem("bc_hist")||"[]")}catch(_){}
const [vids,find,u]=await Promise.all([publicVideos(),loadStatsMap("video"),userReady()]);
const byId=Object.fromEntries(vids.map(v=>[v.id,v]));
const seen=new Set(),mine=[];
for(const h of local){const v=byId[h.id];if(v&&!seen.has(v.id)){seen.add(v.id);mine.push({v,t:h.t})}}
// এই ওয়েবসাইট ছাড়া অন্য জায়গায় (যেমন অ্যাপে) দেখা ভিডিও - সময় জানা নেই
let other=[];
if(u){
  try{
    const vs=(await getDocs(query(collection(db,"videoViews"),where("uid","==",u.uid),limit(200)))).docs;
    const suf="_"+u.uid;
    const stats=await statDocs("videoStats",vs.map(d=>d.data().videoId||(d.id.endsWith(suf)?d.id.slice(0,-suf.length):"")));
    other=stats.map(s=>matchVideo(s,vids)).filter(v=>v&&!seen.has(v.id));
    other=[...new Set(other)];
  }catch(_){}
}
const day=t=>{const d=new Date(t),n=new Date(),s=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime(),diff=Math.round((s(n)-s(d))/864e5);return diff===0?"আজ":diff===1?"গতকাল":d.toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"})};
function draw(){
  let html='<div class="pt" style="display:flex;justify-content:space-between;align-items:center">Watch history'+(mine.length?'<button class="btn-b ghost" id="clr">Clear</button>':'')+'</div>';
  let last="";
  for(const {v,t} of mine){const d=day(t);if(d!==last){html+=`<div class="hday">${d}</div>`;last=d}html+=videoRow(v,find)}
  if(other.length)html+=`<div class="sec2">আপনার দেখা অন্যান্য ভিডিও (অ্যাপ বা অন্য ডিভাইস)</div>`+other.map(v=>videoRow(v,find)).join("");
  if(!mine.length&&!other.length)html+='<div class="msg">দেখা ভিডিওর তালিকা এখানে দেখাবে</div>';
  main.innerHTML=html;
  const c=document.getElementById("clr");
  if(c)c.onclick=()=>{if(confirm("এই ডিভাইসের দেখার ইতিহাস মুছবেন?")){try{localStorage.removeItem("bc_hist")}catch(_){}mine.length=0;draw()}};
}
draw();
