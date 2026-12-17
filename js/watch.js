import {db,auth,provider,signInWithPopup,signOut,onAuthStateChanged,NOAV,safe,titleOf,duration,timeAgo} from "./firebase.js";
import {doc,getDoc,collection,query,where,limit,onSnapshot,addDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {getStats,likeState,setLike,setDislike,recordView,isSubbed,setSub,fmtN,fmtViews} from "./engage.js";
const el=id=>document.getElementById(id);
const id=new URLSearchParams(location.search).get("id");
if(!id)location.replace("index.html");

/* ---------- ACCOUNT / MENU / SEARCH ---------- */
el("userAvatar").src=NOAV;el("menuAvatar").src=NOAV;
onAuthStateChanged(auth,u=>{
  el("userAvatar").src=u?.photoURL||NOAV;el("menuAvatar").src=u?.photoURL||NOAV;
  el("menuName").textContent=u?.displayName||(u?"User":"Guest");
  el("menuEmail").textContent=u?.email||"Not signed in";
  el("cmMe").innerHTML=u?.photoURL?`<img src="${safe(u.photoURL)}" alt="">`:"B";
  if(v){refreshEngage().then(()=>{renderInfo();countView()});loadComments()}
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
const go=q=>{q=q.trim();location.href="index.html"+(q?"?q="+encodeURIComponent(q):"")};
el("searchFormPc").addEventListener("submit",e=>{e.preventDefault();go(el("searchPc").value)});
el("searchFormMobile").addEventListener("submit",e=>{e.preventDefault();go(el("searchMobile").value)});
el("micBtn").addEventListener("click",()=>{
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){alert("এই ব্রাউজারে ভয়েস সার্চ নেই");return}
  const r=new SR();r.lang="bn-BD";r.onresult=e=>go(e.results[0][0].transcript);r.start();
});

/* ---------- VIDEO ---------- */
let v=null,counted=false,E={stats:null,subs:null,liked:false,disliked:false,subbed:false};
const chId=()=>v.ownerUid||v.channelName||"BChitro";
(async()=>{
  try{
    const s=await getDoc(doc(db,"videos",id));
    if(!s.exists()||typeof s.data().videoUrl!=="string"){el("info").innerHTML='<div class="msg">ভিডিওটি পাওয়া যায়নি</div>';return}
    v={id:s.id,...s.data()};
  }catch(e){el("info").innerHTML='<div class="msg">ভিডিও লোড করা যায়নি</div>';return}
  const p=el("player");p.src=v.videoUrl;if(v.thumbnailUrl)p.poster=v.thumbnailUrl;p.play().catch(()=>{});
  document.title=titleOf(v)+" - BChitro";
  await refreshEngage();renderInfo();loadComments();countView();
})();

async function refreshEngage(){
  const cid=chId();
  const [st,cs]=await Promise.all([getStats("videoStats",[id]),getStats("channelStats",[cid])]);
  E.stats=st[id]||null;E.subs=cs[cid]?.subscribers??null;
  if(auth.currentUser){[E.liked,E.disliked]=await likeState("video",id);E.subbed=await isSubbed(cid)}
  else{E.liked=E.disliked=E.subbed=false}
}
async function countView(){
  if(counted||!auth.currentUser||!v)return;counted=true;
  if(await recordView("video",v)){await refreshEngage();renderInfo()}
}
const need=async()=>{if(!auth.currentUser)await switchAccount();return !!auth.currentUser};

function renderInfo(){
  const ch=v.channelName||"BChitro",cid=chId();
  const views=E.stats?fmtViews(E.stats.views):(v.views||"0 views");
  const likes=E.stats?(Number(E.stats.likes)||0):(Number(v.likes)||0);
  el("info").innerHTML=`
<h1 class="w-title">${safe(titleOf(v))}</h1>
<div class="w-row">
  <div class="ch"><a class="avatar" href="channel.html?name=${encodeURIComponent(ch)}">${v.channelPhoto?`<img src="${safe(v.channelPhoto)}" alt="">`:safe(ch[0])}</a>
  <div><a href="channel.html?name=${encodeURIComponent(ch)}"><b>${safe(ch)}</b></a><small>${E.subs!=null?fmtN(E.subs)+" subscribers":""}</small></div></div>
  <button class="sub-btn ${E.subbed?"on":""}" id="subBtn">${E.subbed?"Subscribed":"Subscribe"}</button>
  <div class="actions">
    <div class="pill"><button id="likeBtn" class="${E.liked?"on":""}">👍 <span>${likes?fmtN(likes):"Like"}</span></button><span class="sep"></span><button id="dislikeBtn" class="${E.disliked?"on":""}">👎</button></div>
    <div class="pill single"><button id="shareBtn">↗ Share</button></div>
    <div class="pill single"><a href="${safe(v.videoUrl)}" download target="_blank" rel="noopener"><button>⬇ Download</button></a></div>
  </div>
</div>
<div class="desc" id="desc"><b>${safe(views)} • ${safe(timeAgo(v))}${v.category?" • "+safe(v.category):""}</b>
<div class="txt">${safe(v.description||"")}</div><div class="more">...more</div></div>`;
  const run=async f=>{if(!await need())return;try{await refreshEngage();await f();await refreshEngage();renderInfo()}catch(e){alert("সেভ হয়নি: "+(e.code||e.message))}};
  el("subBtn").onclick=()=>run(()=>setSub(cid,ch,!E.subbed));
  el("likeBtn").onclick=()=>run(async()=>{if(!E.liked&&E.disliked)await setDislike(v,false,false);await setLike("video",v,!E.liked)});
  el("dislikeBtn").onclick=()=>run(()=>setDislike(v,!E.disliked,E.liked));
  el("shareBtn").onclick=async()=>{const url=location.href;if(navigator.share){try{await navigator.share({title:titleOf(v),url})}catch(_){}}else{try{await navigator.clipboard.writeText(url);el("shareBtn").textContent="✓ Copied"}catch(_){}}};
  el("desc").onclick=e=>{e.currentTarget.classList.toggle("open");e.currentTarget.querySelector(".more").textContent=e.currentTarget.classList.contains("open")?"Show less":"...more"};
}

/* ---------- COMMENTS (rules: top-level comments collection) ---------- */
const input=el("cmInput");input.maxLength=2000;
input.addEventListener("focus",()=>el("cmBtns").classList.add("show"));
el("cmCancel").onclick=()=>{input.value="";el("cmBtns").classList.remove("show")};
el("cmGo").onclick=async()=>{
  const text=input.value.trim();if(!text||!v)return;
  if(!await need())return;
  const u=auth.currentUser;
  try{
    await addDoc(collection(db,"comments"),{videoId:id,type:"video",ownerUid:u.uid,videoOwnerUid:v.ownerUid||"",text,likes:0,dislikes:0,parentId:null,name:u.displayName||"User",photo:u.photoURL||"",createdAt:serverTimestamp()});
    input.value="";el("cmBtns").classList.remove("show");
  }catch(e){alert("কমেন্ট করা যায়নি: "+(e.code||e.message))}
};
let unCm=null;
const cms=c=>c.createdAt?.toMillis?.()||Date.now();
function loadComments(){
  unCm?.();
  unCm=onSnapshot(query(collection(db,"comments"),where("videoId","==",id),limit(100)),s=>{
    const l=s.docs.map(d=>d.data()).filter(c=>!c.parentId).sort((a,b)=>cms(b)-cms(a));
    el("cmHead").textContent=l.length+" Comments";
    el("comments").innerHTML=l.map(c=>{const n=c.name||c.userName||"User",p=c.photo||c.userPhoto||"";return `<div class="cm"><div class="avatar">${p?`<img src="${safe(p)}" alt="">`:safe(n[0])}</div><div><div class="who">${safe(n)}<span>${safe(timeAgo(c))}</span></div><p>${safe(c.text)}</p></div></div>`}).join("");
  },()=>{el("cmHead").textContent="Comments";el("comments").innerHTML='<div class="msg" style="padding:16px">কমেন্ট দেখতে সাইন-ইন করুন</div>'});
}

/* ---------- RELATED ---------- */
onSnapshot(query(collection(db,"videos"),where("visibility","==","public"),limit(30)),async s=>{
  const list=s.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.id!==id&&x.visibility==="public"&&typeof x.videoUrl==="string");
  const st=await getStats("videoStats",list.map(x=>x.id));
  el("related").innerHTML=list.map(x=>`<div class="rel"><a class="thumb" href="watch.html?id=${safe(x.id)}">${x.thumbnailUrl?`<img src="${safe(x.thumbnailUrl)}" loading="lazy" alt="">`:`<div class="noimg">▶</div>`}${x.durationMs?`<span class="duration">${safe(duration(x.durationMs))}</span>`:""}</a>
<div class="v-text"><a class="v-title" href="watch.html?id=${safe(x.id)}">${safe(titleOf(x))}</a><div class="v-meta">${safe(x.channelName||"BChitro")}<br>${safe(st[x.id]?fmtViews(st[x.id].views):(x.views||"0 views"))} • ${safe(timeAgo(x))}</div></div></div>`).join("");
});
