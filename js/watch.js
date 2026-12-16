import {db,auth,provider,signInWithPopup,signOut,onAuthStateChanged,NOAV,safe,titleOf,duration,timeAgo} from "./firebase.js";
import {doc,getDoc,collection,query,where,limit,orderBy,onSnapshot,addDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
const el=id=>document.getElementById(id);
const id=new URLSearchParams(location.search).get("id");
if(!id)location.replace("index.html");
const ls={get:k=>{try{return localStorage.getItem(k)}catch(_){return null}},set:(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(_){}}};

/* ---------- ACCOUNT / MENU / SEARCH ---------- */
el("userAvatar").src=NOAV;el("menuAvatar").src=NOAV;
onAuthStateChanged(auth,u=>{
  el("userAvatar").src=u?.photoURL||NOAV;el("menuAvatar").src=u?.photoURL||NOAV;
  el("menuName").textContent=u?.displayName||(u?"User":"Guest");
  el("menuEmail").textContent=u?.email||"Not signed in";
  el("cmMe").innerHTML=u?.photoURL?`<img src="${safe(u.photoURL)}" alt="">`:"B";
  if(v)loadComments();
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
let v=null;
(async()=>{
  try{
    const s=await getDoc(doc(db,"videos",id));
    if(!s.exists()||typeof s.data().videoUrl!=="string"){el("info").innerHTML='<div class="msg">ভিডিওটি পাওয়া যায়নি</div>';return}
    v={id:s.id,...s.data()};
  }catch(e){el("info").innerHTML='<div class="msg">ভিডিও লোড করা যায়নি</div>';return}
  const p=el("player");p.src=v.videoUrl;if(v.thumbnailUrl)p.poster=v.thumbnailUrl;p.play().catch(()=>{});
  document.title=titleOf(v)+" - BChitro";
  renderInfo();loadComments();
})();

function renderInfo(){
  const ch=v.channelName||"BChitro",subKey="sub:"+ch,likeKey="like:"+id;
  const st=ls.get(likeKey),likes=(Number(v.likes)||0)+(st==="like"?1:0);
  el("info").innerHTML=`
<h1 class="w-title">${safe(titleOf(v))}</h1>
<div class="w-row">
  <div class="ch"><a class="avatar" href="channel.html?name=${encodeURIComponent(ch)}">${v.channelPhoto?`<img src="${safe(v.channelPhoto)}" alt="">`:safe(ch[0])}</a>
  <div><a href="channel.html?name=${encodeURIComponent(ch)}"><b>${safe(ch)}</b></a><small>${safe(v.subscribers||"")}</small></div></div>
  <button class="sub-btn ${ls.get(subKey)?"on":""}" id="subBtn">${ls.get(subKey)?"Subscribed":"Subscribe"}</button>
  <div class="actions">
    <div class="pill"><button id="likeBtn" class="${st==="like"?"on":""}">👍 <span>${likes||"Like"}</span></button><span class="sep"></span><button id="dislikeBtn" class="${st==="dislike"?"on":""}">👎</button></div>
    <div class="pill single"><button id="shareBtn">↗ Share</button></div>
    <div class="pill single"><a href="${safe(v.videoUrl)}" download target="_blank" rel="noopener"><button>⬇ Download</button></a></div>
  </div>
</div>
<div class="desc" id="desc"><b>${safe(v.views||"0 views")} • ${safe(timeAgo(v))}${v.category?" • "+safe(v.category):""}</b>
<div class="txt">${safe(v.description||"")}</div><div class="more">...more</div></div>`;
  el("subBtn").onclick=e=>{const on=!ls.get(subKey);ls.set(subKey,on?"1":"");e.target.classList.toggle("on",on);e.target.textContent=on?"Subscribed":"Subscribe"};
  const setLike=t=>{ls.set(likeKey,ls.get(likeKey)===t?"":t);renderInfo()};
  el("likeBtn").onclick=()=>setLike("like");el("dislikeBtn").onclick=()=>setLike("dislike");
  el("shareBtn").onclick=async()=>{const url=location.href;if(navigator.share){try{await navigator.share({title:titleOf(v),url})}catch(_){}}else{try{await navigator.clipboard.writeText(url);el("shareBtn").textContent="✓ Copied"}catch(_){}}};
  el("desc").onclick=e=>{e.currentTarget.classList.toggle("open");e.currentTarget.querySelector(".more").textContent=e.currentTarget.classList.contains("open")?"Show less":"...more"};
}

/* ---------- COMMENTS (rules: top-level comments collection) ---------- */
const input=el("cmInput");input.maxLength=2000;
input.addEventListener("focus",()=>el("cmBtns").classList.add("show"));
el("cmCancel").onclick=()=>{input.value="";el("cmBtns").classList.remove("show")};
el("cmGo").onclick=async()=>{
  const text=input.value.trim();if(!text||!v)return;
  if(!auth.currentUser){await switchAccount();if(!auth.currentUser)return}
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
onSnapshot(query(collection(db,"videos"),where("visibility","==","public"),limit(30)),s=>{
  const list=s.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.id!==id&&x.visibility==="public"&&typeof x.videoUrl==="string");
  el("related").innerHTML=list.map(x=>`<div class="rel"><a class="thumb" href="watch.html?id=${safe(x.id)}">${x.thumbnailUrl?`<img src="${safe(x.thumbnailUrl)}" loading="lazy" alt="">`:`<div class="noimg">▶</div>`}${x.durationMs?`<span class="duration">${safe(duration(x.durationMs))}</span>`:""}</a>
<div class="v-text"><a class="v-title" href="watch.html?id=${safe(x.id)}">${safe(titleOf(x))}</a><div class="v-meta">${safe(x.channelName||"BChitro")}<br>${safe(x.views||"0 views")} • ${safe(timeAgo(x))}</div></div></div>`).join("");
});
