import {db,auth,provider,signInWithPopup,signOut,onAuthStateChanged,NOAV,safe,titleOf,duration,timeAgo} from "./firebase.js";
import {findChannelStat,isSubbed,setSub} from "./engage.js";
import {collection,query,where,getDocs} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
const el=id=>document.getElementById(id);
document.querySelector(".bell")?.addEventListener("click",()=>{location.href="notifications.html"});
const name=new URLSearchParams(location.search).get("name");
if(!name)location.replace("index.html");
const ls={get:k=>{try{return localStorage.getItem(k)}catch(_){return null}},set:(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(_){}}};

/* ---------- ACCOUNT / MENU / SEARCH ---------- */
el("userAvatar").src=NOAV;el("menuAvatar").src=NOAV;
onAuthStateChanged(auth,u=>{
  el("userAvatar").src=u?.photoURL||NOAV;el("menuAvatar").src=u?.photoURL||NOAV;
  el("menuName").textContent=u?.displayName||(u?"User":"Guest");
  el("menuEmail").textContent=u?.email||"Not signed in";
});
window.toggleAccountMenu=()=>{const m=el("accountMenu");if(m.classList.contains("show")){m.classList.remove("show");return}if(!auth.currentUser){switchAccount();return}m.classList.add("show")};
window.switchAccount=async()=>{provider.setCustomParameters({prompt:"select_account"});try{await signInWithPopup(auth,provider);el("accountMenu").classList.remove("show")}catch(e){}};
window.signOutUser=async()=>{await signOut(auth);el("accountMenu").classList.remove("show")};
el("userAvatar").addEventListener("click",e=>{e.stopPropagation();toggleAccountMenu()});
document.addEventListener("click",e=>{if(!e.target.closest("#accountMenu"))el("accountMenu").classList.remove("show")});
const sb=el("sidebar"),scrim=el("scrim");
el("menuBtn").addEventListener("click",()=>{sb.classList.toggle("open");scrim.classList.toggle("show")});
scrim.addEventListener("click",()=>{sb.classList.remove("open");scrim.classList.remove("show")});
el("openSearch").addEventListener("click",()=>{el("mobileSearch").classList.add("show");el("searchMobile").focus()});
el("closeSearch").addEventListener("click",()=>el("mobileSearch").classList.remove("show"));
const go=q=>{q=q.trim();location.href="search.html"+(q?"?q="+encodeURIComponent(q):"")};
el("searchFormPc").addEventListener("submit",e=>{e.preventDefault();go(el("searchPc").value)});
el("searchFormMobile").addEventListener("submit",e=>{e.preventDefault();go(el("searchMobile").value)});
el("micBtn").addEventListener("click",()=>{
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){alert("এই ব্রাউজারে ভয়েস সার্চ নেই");return}
  const r=new SR();r.lang="bn-BD";r.onresult=e=>go(e.results[0][0].transcript);r.start();
});

/* ---------- SUBSCRIBE ---------- */
let chStat=null,subOn=false;
const paintSub=()=>{el("subBtn").classList.toggle("on",subOn);el("subBtn").textContent=subOn?"Subscribed":"Subscribe"};
const refreshSub=async()=>{chStat=await findChannelStat(name);subOn=chStat&&auth.currentUser?await isSubbed(chStat.id):false;paintSub()};
el("subBtn").onclick=async()=>{
  if(!auth.currentUser)await switchAccount();
  if(!auth.currentUser)return;
  try{await refreshSub();if(!chStat)throw new Error("এই চ্যানেলের সাবস্ক্রাইব তথ্য এখনো অ্যাপে তৈরি হয়নি");await setSub(chStat.id,name,!subOn);subOn=!subOn;paintSub()}catch(e){alert("সেভ হয়নি: "+(e.code||e.message))}
};
paintSub();
onAuthStateChanged(auth,()=>refreshSub());
el("chName").textContent=name;document.title=name+" - BChitro";

/* ---------- DATA ---------- */
let videos=[],shorts=[],tab="videos",sort="new";
const ms=v=>v.createdAt?.toMillis?.()||0;
async function load(col){
  const s=await getDocs(query(collection(db,col),where("channelName","==",name),where("visibility","==","public")));
  return s.docs.map(d=>({id:d.id,...d.data()})).filter(v=>typeof v.videoUrl==="string");
}
(async()=>{
  el("tabBody").innerHTML='<div class="msg">Loading...</div>';
  try{[videos,shorts]=await Promise.all([load("videos"),load("shorts")])}
  catch(e){el("tabBody").innerHTML='<div class="msg">লোড করা যায়নি</div>';return}
  const photo=[...videos,...shorts].find(v=>v.channelPhoto)?.channelPhoto;
  refreshSub();
  el("chAv").innerHTML=photo?`<img src="${safe(photo)}" alt="">`:safe(name[0]);
  el("chStat").textContent=videos.length+" videos • "+shorts.length+" shorts";
  render();
})();

el("tabs").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;
  el("tabs").querySelectorAll("button").forEach(x=>x.classList.remove("active"));b.classList.add("active");tab=b.dataset.t;render()});
el("tabBody").addEventListener("click",e=>{const b=e.target.closest(".sorts button");if(!b)return;sort=b.dataset.s;render()});

function render(){
  const body=el("tabBody");
  if(tab==="videos"){
    if(!videos.length){body.innerHTML='<div class="msg">এই চ্যানেলে কোনো ভিডিও নেই</div>';return}
    const l=[...videos].sort((a,b)=>sort==="new"?ms(b)-ms(a):ms(a)-ms(b));
    body.innerHTML=`<div class="sorts"><button data-s="new" class="${sort==="new"?"active":""}">Latest</button><button data-s="old" class="${sort==="old"?"active":""}">Oldest</button></div>
<div class="video-grid">${l.map(v=>`<div class="video-card"><a class="thumb" href="watch.html?id=${safe(v.id)}">${v.thumbnailUrl?`<img src="${safe(v.thumbnailUrl)}" loading="lazy" alt="">`:`<div class="noimg">▶</div>`}${v.durationMs?`<span class="duration">${safe(duration(v.durationMs))}</span>`:""}</a>
<div class="v-info"><div class="v-text"><a class="v-title" href="watch.html?id=${safe(v.id)}">${safe(titleOf(v))}</a><div class="v-meta">${safe(v.views||"0 views")} • ${safe(timeAgo(v))}</div></div></div></div>`).join("")}</div>`;
  }else if(tab==="shorts"){
    if(!shorts.length){body.innerHTML='<div class="msg">এই চ্যানেলে কোনো Shorts নেই</div>';return}
    body.innerHTML=`<div class="shorts-grid">${[...shorts].sort((a,b)=>ms(b)-ms(a)).map(v=>`<a class="sc" href="shorts.html?id=${safe(v.id)}"><video src="${safe(v.videoUrl)}" muted playsinline preload="metadata"></video><div>${safe(titleOf(v))}</div></a>`).join("")}</div>`;
  }else{
    const first=[...videos,...shorts].sort((a,b)=>ms(a)-ms(b)).find(v=>ms(v));
    const desc=[...videos,...shorts].find(v=>v.channelDescription)?.channelDescription;
    body.innerHTML=`<div class="about"><h3>About</h3>${desc?`<p>${safe(desc)}</p>`:""}<div class="row">📺 ${videos.length} videos • ▶️ ${shorts.length} shorts</div>${first?`<div class="row">📅 প্রথম আপলোড: ${first.createdAt.toDate().toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"})}</div>`:""}</div>`;
  }
}
