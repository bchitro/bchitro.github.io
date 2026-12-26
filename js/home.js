import {db,auth,provider,signInWithPopup,signOut,onAuthStateChanged,NOAV,safe,titleOf,duration,timeAgo} from "./firebase.js";
import {loadStatsMap,fmtViews} from "./engage.js";
import {collection,query,where,limit,onSnapshot} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
const el=id=>document.getElementById(id);
document.querySelector(".bell")?.addEventListener("click",()=>{location.href="notifications.html"});
let videos=[],shorts=[],activeCat="সব",loaded=false,statsMap={};

/* ---------- ACCOUNT ---------- */
el("userAvatar").src=NOAV;el("menuAvatar").src=NOAV;
onAuthStateChanged(auth,user=>{
  el("userAvatar").src=user?.photoURL||NOAV;
  el("menuAvatar").src=user?.photoURL||NOAV;
  el("menuName").textContent=user?.displayName||(user?"User":"Guest");
  el("menuEmail").textContent=user?.email||"Not signed in";
  if(loaded)loadStats();
});
window.toggleAccountMenu=()=>{
  const m=el("accountMenu");
  if(m.classList.contains("show")){m.classList.remove("show");return}
  if(!auth.currentUser){switchAccount();return}
  m.classList.add("show");
};
window.switchAccount=async()=>{
  provider.setCustomParameters({prompt:"select_account"});
  try{await signInWithPopup(auth,provider);el("accountMenu").classList.remove("show")}catch(e){}
};
window.signOutUser=async()=>{await signOut(auth);el("accountMenu").classList.remove("show")};
el("userAvatar").addEventListener("click",e=>{e.stopPropagation();toggleAccountMenu()});

/* ---------- SIDEBAR ---------- */
const sb=el("sidebar"),scrim=el("scrim");
el("menuBtn").addEventListener("click",()=>{
  if(innerWidth>=900){document.body.classList.toggle("mini")}
  else{sb.classList.toggle("open");scrim.classList.toggle("show")}
});
scrim.addEventListener("click",()=>{sb.classList.remove("open");scrim.classList.remove("show")});

/* ---------- SEARCH ---------- */
const getSearch=()=>(el("searchMobile").value||el("searchPc").value||"").trim().toLowerCase();
el("openSearch").addEventListener("click",()=>{el("mobileSearch").classList.add("show");el("searchMobile").focus()});
el("closeSearch").addEventListener("click",()=>el("mobileSearch").classList.remove("show"));
const sync=src=>{const o=src===el("searchPc")?el("searchMobile"):el("searchPc");o.value=src.value;renderVideos()};
el("searchPc").addEventListener("input",e=>sync(e.target));
el("searchMobile").addEventListener("input",e=>sync(e.target));
["searchFormPc","searchFormMobile"].forEach(id=>el(id).addEventListener("submit",e=>{e.preventDefault();renderVideos();el("mobileSearch").classList.remove("show")}));
el("micBtn").addEventListener("click",()=>{
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){alert("এই ব্রাউজারে ভয়েস সার্চ নেই");return}
  const r=new SR();r.lang="bn-BD";
  r.onresult=e=>{el("searchPc").value=e.results[0][0].transcript;sync(el("searchPc"))};
  r.start();
});

/* ---------- CHIPS ---------- */
el("chips").addEventListener("click",e=>{
  const b=e.target.closest("button");if(!b)return;
  el("chips").querySelectorAll("button").forEach(x=>x.classList.remove("active"));
  b.classList.add("active");activeCat=b.dataset.cat;renderVideos();
});

/* ---------- DATA ---------- */
const skeleton=n=>Array(n).fill(`<div class="video-card sk"><div class="thumb"></div><div class="v-info"><div class="avatar"></div><div class="v-text"><i style="width:90%"></i><i style="width:60%"></i></div></div></div>`).join("");
el("videos").innerHTML=skeleton(8);
onSnapshot(query(collection(db,"videos"),where("visibility","==","public"),limit(30)),s=>{
  videos=s.docs.map(d=>({id:d.id,...d.data()})).filter(v=>v.visibility==="public"&&typeof v.videoUrl==="string");
  loaded=true;renderVideos();loadStats();
});
onSnapshot(query(collection(db,"shorts"),where("visibility","==","public"),limit(20)),s=>{
  shorts=s.docs.map(d=>({id:d.id,...d.data()})).filter(v=>v.visibility==="public"&&typeof v.videoUrl==="string");
  renderShorts();
});

/* ---------- RENDER ---------- */
let findV=()=>null;
const viewsOf=v=>{const s=findV(v);return safe(s?fmtViews(s.views):(v.views||"0 views"))};
async function loadStats(){findV=await loadStatsMap("video");renderVideos()}
function renderVideos(){
  if(!loaded)return;
  const q=getSearch();
  const list=videos.filter(v=>{
    const t=(titleOf(v)+" "+(v.channelName||"")+" "+(v.category||"")).toLowerCase();
    return (activeCat==="সব"||v.category===activeCat)&&t.includes(q);
  });
  el("status").textContent=list.length?"":"No video found";
  el("videos").innerHTML=list.map(v=>{
    const id=safe(v.id),ch=safe(v.channelName||"BChitro");
    return `<div class="video-card" data-id="${id}">
<a class="thumb" href="watch.html?id=${id}">${v.thumbnailUrl?`<img src="${safe(v.thumbnailUrl)}" loading="lazy" alt="">`:`<div class="noimg">▶</div>`}${v.durationMs?`<span class="duration">${safe(duration(v.durationMs))}</span>`:""}</a>
<div class="v-info">
<a class="avatar" href="channel.html?name=${encodeURIComponent(v.channelName||"")}">${v.channelPhoto?`<img src="${safe(v.channelPhoto)}" alt="">`:ch[0]}</a>
<div class="v-text"><a class="v-title" href="watch.html?id=${id}">${safe(titleOf(v))}</a>
<div class="v-meta"><a href="channel.html?name=${encodeURIComponent(v.channelName||"")}">${ch}</a><br>${viewsOf(v)} • ${safe(timeAgo(v))}</div></div>
<button class="dots" data-menu="${id}" aria-label="More">⋮</button>
</div></div>`}).join("");
}
function renderShorts(){
  el("shortSection").style.display=shorts.length?"block":"none";
  el("shorts").innerHTML=shorts.map(v=>`<a class="short-card" href="shorts.html?id=${safe(v.id)}"><video src="${safe(v.videoUrl)}" muted playsinline preload="metadata"></video><div class="short-info">${safe(titleOf(v))}</div></a>`).join("");
}

/* ---------- ⋮ MENU ---------- */
function closePop(){document.querySelectorAll(".pop").forEach(p=>p.remove())}
document.addEventListener("click",e=>{
  const d=e.target.closest(".dots");
  if(!e.target.closest(".pop"))closePop();
  if(!e.target.closest("#accountMenu"))el("accountMenu").classList.remove("show");
  if(!d)return;
  const card=d.closest(".video-card");
  const p=document.createElement("div");p.className="pop";
  p.innerHTML=`<button data-a="share">🔗 Share</button><button data-a="copy">📋 Copy link</button>`;
  p.dataset.id=card.dataset.id;card.appendChild(p);
});
document.addEventListener("click",async e=>{
  const b=e.target.closest(".pop button");if(!b)return;
  const url=new URL("watch.html?id="+b.parentElement.dataset.id,location.href).href;
  if(b.dataset.a==="share"&&navigator.share){try{await navigator.share({url})}catch(_){}}
  else{try{await navigator.clipboard.writeText(url)}catch(_){}}
  closePop();
});
