import {mountLayout} from "./layout.js";
import {safe,titleOf} from "./firebase.js";
import {publicVideos,publicShorts,videoRow,shortsRow} from "./lists.js";
import {loadStatsMap} from "./engage.js";
const q=(new URLSearchParams(location.search).get("q")||"").trim();
mountLayout("",{q});document.title=(q?q+" - ":"")+"Search - BChitro";
const main=document.getElementById("main");
if(!q){main.innerHTML='<div class="msg">উপরের বক্সে কিছু লিখে সার্চ করুন</div>'}
else{
  main.innerHTML='<div class="msg">Loading...</div>';
  let vids=[],shs=[],find=()=>null;
  try{[vids,shs,find]=await Promise.all([publicVideos(),publicShorts(),loadStatsMap("video")])}
  catch(e){main.innerHTML='<div class="msg">সার্চ করা যায়নি</div>';throw e}
  const words=q.toLowerCase().split(/\s+/).filter(Boolean);
  const hay=v=>(titleOf(v)+" "+(v.title||"")+" "+(v.channelName||"")+" "+(v.category||"")+" "+(v.description||"")).toLowerCase();
  const score=v=>{const t=titleOf(v).toLowerCase(),c=(v.channelName||"").toLowerCase();let s=0;if(t.includes(q.toLowerCase()))s+=5;if(c.includes(q.toLowerCase()))s+=3;return s};
  const ok=v=>{const h=hay(v);return words.every(w=>h.includes(w))};
  const mv=vids.filter(ok).sort((a,b)=>score(b)-score(a)||(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0));
  const ms=shs.filter(ok).sort((a,b)=>score(b)-score(a));
  const names=[...new Set([...vids,...shs].map(v=>v.channelName).filter(n=>n&&words.every(w=>n.toLowerCase().includes(w))))];
  let tab="all";
  const draw=()=>{
    const chs=names.slice(0,3).map(n=>{const v=vids.find(x=>x.channelName===n&&x.channelPhoto)||{channelName:n};const cnt=vids.filter(x=>x.channelName===n).length;
      return `<a class="chrow" href="channel.html?name=${encodeURIComponent(n)}"><span class="avatar">${v.channelPhoto?`<img src="${safe(v.channelPhoto)}" alt="">`:safe(n[0])}</span><span><b>${safe(n)}</b><small>${cnt} videos</small></span></a>`}).join("");
    let body="";
    if(tab!=="shorts")body+=(tab==="all"?chs:"")+mv.map(v=>videoRow(v,find)).join("");
    if(tab==="all"&&ms.length)body+=`<div class="sec2">🔥 Shorts</div>${shortsRow(ms.slice(0,12))}`;
    if(tab==="shorts")body+=ms.length?shortsRow(ms):"";
    if(!mv.length&&!ms.length&&!names.length)body='<div class="msg">"'+safe(q)+'" এর জন্য কিছু পাওয়া যায়নি</div>';
    main.innerHTML=`<div class="tabs2"><button data-t="all" class="${tab==="all"?"on":""}">All</button><button data-t="videos" class="${tab==="videos"?"on":""}">Videos (${mv.length})</button><button data-t="shorts" class="${tab==="shorts"?"on":""}">Shorts (${ms.length})</button></div>${body}`;
  };
  main.addEventListener("click",e=>{const b=e.target.closest(".tabs2 button");if(b){tab=b.dataset.t;draw()}});
  draw();
}
