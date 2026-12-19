// ভিডিও তালিকার কমন ফাংশন
import {db,safe,titleOf,duration,timeAgo} from "./firebase.js";
import {collection,query,where,limit,getDocs,documentId} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {fmtViews} from "./engage.js";
const pub=async(c,max)=>{const s=await getDocs(query(collection(db,c),where("visibility","==","public"),limit(max)));return s.docs.map(d=>({id:d.id,...d.data()})).filter(v=>typeof v.videoUrl==="string")};
export const publicVideos=(max=300)=>pub("videos",max);
export const publicShorts=(max=100)=>pub("shorts",max);
export async function statDocs(coll,ids){
  const out=[];ids=[...new Set(ids.filter(Boolean))];
  try{for(let i=0;i<ids.length;i+=30){const s=await getDocs(query(collection(db,coll),where(documentId(),"in",ids.slice(i,i+30))));s.docs.forEach(d=>out.push({id:d.id,...d.data()}))}}catch(_){}
  return out;
}
export function matchVideo(stat,videos){
  const tt=v=>[...new Set([((v.customTitle||"").trim())||v.title,v.title])];
  const c=videos.filter(v=>tt(v).includes(stat.title)&&(v.channelName||"")===stat.channelName);
  if(stat.uploadTime){const m=c.filter(v=>v.uploadTime===stat.uploadTime);if(m.length)return m[0]}
  return c[0]||null;
}
const thumb=v=>`<a class="thumb" href="watch.html?id=${safe(v.id)}">${v.thumbnailUrl?`<img src="${safe(v.thumbnailUrl)}" loading="lazy" alt="">`:`<div class="noimg">▶</div>`}${v.durationMs?`<span class="duration">${safe(duration(v.durationMs))}</span>`:""}</a>`;
const chUrl=v=>"channel.html?name="+encodeURIComponent(v.channelName||"");
const avatar=v=>`<a class="avatar" href="${chUrl(v)}">${v.channelPhoto?`<img src="${safe(v.channelPhoto)}" alt="">`:safe((v.channelName||"B")[0])}</a>`;
const views=(v,find)=>{const s=find?find(v):null;return safe(s?fmtViews(s.views):(v.views||"0 views"))};
export function videoCard(v,find){
  return `<div class="video-card">${thumb(v)}<div class="v-info">${avatar(v)}<div class="v-text"><a class="v-title" href="watch.html?id=${safe(v.id)}">${safe(titleOf(v))}</a><div class="v-meta"><a href="${chUrl(v)}">${safe(v.channelName||"BChitro")}</a><br>${views(v,find)} • ${safe(timeAgo(v))}</div></div></div></div>`;
}
export function videoRow(v,find){
  return `<div class="sr">${thumb(v)}<div class="sr-in"><a class="v-title" href="watch.html?id=${safe(v.id)}">${safe(titleOf(v))}</a><div class="v-meta">${views(v,find)} • ${safe(timeAgo(v))}</div><a class="sr-ch" href="${chUrl(v)}">${avatar(v).replace('<a class="avatar" href="'+chUrl(v)+'">','<span class="avatar">').replace(/<\/a>$/,"</span>")}${safe(v.channelName||"BChitro")}</a>${v.description?`<div class="sr-desc">${safe(v.description)}</div>`:""}</div></div>`;
}
export const shortsRow=l=>`<div class="shorts-row2">${l.map(v=>`<a href="shorts.html?id=${safe(v.id)}"><video src="${safe(v.videoUrl)}" muted playsinline preload="metadata"></video><div>${safe(titleOf(v))}</div></a>`).join("")}</div>`;
