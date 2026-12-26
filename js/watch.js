import {db,auth,provider,signInWithPopup,signOut,onAuthStateChanged,NOAV,safe,titleOf,duration,timeAgo} from "./firebase.js";
import {doc,getDoc,collection,query,where,limit,onSnapshot,addDoc,serverTimestamp,writeBatch} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {shareUrl,appIntent,isAndroid} from "./share.js";
import {findStat,findChannelStat,loadStatsMap,likeState,setLike,setDislike,recordView,isSubbed,setSub,fmtN,fmtViews} from "./engage.js";
const el=id=>document.getElementById(id);
document.querySelector(".bell")?.addEventListener("click",()=>{location.href="notifications.html"});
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
const go=q=>{q=q.trim();location.href="search.html"+(q?"?q="+encodeURIComponent(q):"")};
el("searchFormPc").addEventListener("submit",e=>{e.preventDefault();go(el("searchPc").value)});
el("searchFormMobile").addEventListener("submit",e=>{e.preventDefault();go(el("searchMobile").value)});
el("micBtn").addEventListener("click",()=>{
  const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
  if(!SR){alert("এই ব্রাউজারে ভয়েস সার্চ নেই");return}
  const r=new SR();r.lang="bn-BD";r.onresult=e=>go(e.results[0][0].transcript);r.start();
});

/* ---------- VIDEO ---------- */
let v=null,counted=false,E={stat:null,chan:null,subs:null,liked:false,disliked:false,subbed:false};
let NEXT=null,AP=(()=>{try{return localStorage.getItem("bc_ap")!=="0"}catch(_){return true}})();
(async()=>{
  try{
    const s=await getDoc(doc(db,"videos",id));
    if(!s.exists()||typeof s.data().videoUrl!=="string"){el("info").innerHTML='<div class="msg">ভিডিওটি পাওয়া যায়নি</div>';return}
    v={id:s.id,...s.data()};
  }catch(e){el("info").innerHTML='<div class="msg">ভিডিও লোড করা যায়নি</div>';return}
  const p=el("player");p.src=v.videoUrl;if(v.thumbnailUrl)p.poster=v.thumbnailUrl;p.onended=()=>{if(AP&&NEXT)location.href="watch.html?id="+NEXT.id};p.play().catch(()=>{});
  document.title=titleOf(v)+" - BChitro";
  try{const h=JSON.parse(localStorage.getItem("bc_hist")||"[]").filter(x=>x.id!==id);h.unshift({id,t:Date.now()});localStorage.setItem("bc_hist",JSON.stringify(h.slice(0,100)))}catch(_){}
  await refreshEngage();renderInfo();loadComments();countView();
})();

async function refreshEngage(){
  const [st,ch]=await Promise.all([findStat("video",v),findChannelStat(v.channelName||"")]);
  E.stat=st;E.chan=ch;E.subs=ch?(Number(ch.subscribers)||0):null;
  E.liked=E.disliked=E.subbed=false;
  if(auth.currentUser){
    if(st)[E.liked,E.disliked]=await likeState("video",st.id);
    if(ch)E.subbed=await isSubbed(ch.id);
  }
}
async function countView(){
  if(counted||!auth.currentUser||!v)return;counted=true;
  if(E.stat&&await recordView("video",E.stat)){await refreshEngage();renderInfo()}
}
const need=async()=>{if(!auth.currentUser)await switchAccount();return !!auth.currentUser};

function renderInfo(){
  const ch=v.channelName||"BChitro";
  const views=E.stat?fmtViews(E.stat.views):(v.views||"0 views");
  const likes=E.stat?(Number(E.stat.likes)||0):(Number(v.likes)||0);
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
    ${isAndroid()?'<div class="pill single app"><button id="appBtn">📱 অ্যাপে খুলুন</button></div>':""}
    <div class="pill single"><button id="reportBtn">⚑ Report</button></div>
  </div>
</div>
<div class="desc" id="desc"><b>${safe(views)} • ${safe(timeAgo(v))}${v.category?" • "+safe(v.category):""}</b>
<div class="txt">${safe(v.description||"")}</div><div class="more">...more</div></div>`;
  const run=async f=>{if(!await need())return;try{await refreshEngage();await f();await refreshEngage();renderInfo()}catch(e){alert("সেভ হয়নি: "+(e.code||e.message))}};
  const noStat="এই ভিডিওর পরিসংখ্যান এখনো তৈরি হয়নি। আগে অ্যাপ থেকে একবার ভিডিওটা দেখুন বা লাইক দিন।";
  el("subBtn").onclick=()=>run(async()=>{if(!E.chan)throw new Error("এই চ্যানেলের সাবস্ক্রাইব তথ্য এখনো অ্যাপে তৈরি হয়নি");await setSub(E.chan.id,ch,!E.subbed)});
  el("likeBtn").onclick=()=>run(async()=>{if(!E.stat)throw new Error(noStat);if(!E.liked&&E.disliked)await setDislike(E.stat,false,false);await setLike("video",E.stat,!E.liked)});
  el("dislikeBtn").onclick=()=>run(async()=>{if(!E.stat)throw new Error(noStat);await setDislike(E.stat,!E.disliked,E.liked)});
  el("shareBtn").onclick=async()=>{let url=location.href;try{url=await shareUrl("video",v)}catch(_){}if(navigator.share){try{await navigator.share({title:titleOf(v),url})}catch(_){}}else{try{await navigator.clipboard.writeText(url);el("shareBtn").textContent="✓ Copied"}catch(_){}}};
  if(el("appBtn"))el("appBtn").onclick=async()=>{location.href=await appIntent("video",v)};
  el("reportBtn").onclick=async()=>{
    if(!await need())return;
    const r=await askReason("ভিডিও রিপোর্ট");if(!r)return;
    try{await addDoc(collection(db,"reports"),{reporterUid:auth.currentUser.uid,type:"video",targetTitle:titleOf(v).slice(0,200),targetChannel:(v.channelName||"").slice(0,100),reason:r,createdAt:serverTimestamp()});alert("রিপোর্ট জমা হয়েছে, ধন্যবাদ")}
    catch(e){alert("সম্পন্ন হয়নি: "+(e.code||e.message))}
  };
  el("desc").onclick=e=>{e.currentTarget.classList.toggle("open");e.currentTarget.querySelector(".more").textContent=e.currentTarget.classList.contains("open")?"Show less":"...more"};
}

/* ---------- রিপোর্টের কারণ বাছাই ---------- */
function askReason(title){
  return new Promise(res=>{
    const R=["স্প্যাম বা বিভ্রান্তিকর","অশ্লীল বা যৌন বিষয়বস্তু","সহিংসতা বা ক্ষতিকর","ঘৃণা বা হয়রানি","ভুল তথ্য","অন্য কারণ"];
    const d=document.createElement("div");d.className="rmodal";
    d.innerHTML=`<div class="rbox2"><h3>${title}</h3>${R.map(x=>`<button>${x}</button>`).join("")}<button class="cancel">বাতিল</button></div>`;
    d.addEventListener("click",e=>{const t=e.target.closest("button");if(t){d.remove();res(t.classList.contains("cancel")?null:t.textContent)}else if(e.target===d){d.remove();res(null)}});
    document.body.appendChild(d);
  });
}

/* ---------- COMMENTS (rules: top-level comments collection, রিপ্লাই = parentId) ---------- */
const input=el("cmInput");input.maxLength=2000;
input.addEventListener("focus",()=>el("cmBtns").classList.add("show"));
el("cmCancel").onclick=()=>{input.value="";el("cmBtns").classList.remove("show")};
const mkComment=(text,parentId)=>{const u=auth.currentUser;return {videoId:id,type:"video",ownerUid:u.uid,videoOwnerUid:v.ownerUid||"",text,likes:0,dislikes:0,parentId:parentId||null,name:u.displayName||"User",photo:u.photoURL||"",createdAt:serverTimestamp()}};
el("cmGo").onclick=async()=>{
  const text=input.value.trim();if(!text||!v)return;
  if(!await need())return;
  try{await addDoc(collection(db,"comments"),mkComment(text,null));input.value="";el("cmBtns").classList.remove("show")}
  catch(e){alert("কমেন্ট করা যায়নি: "+(e.code||e.message))}
};
let unCm=null,CM=[],MY={};
const cms=c=>c.createdAt?.toMillis?.()||Date.now();
function loadComments(){
  unCm?.();
  unCm=onSnapshot(query(collection(db,"comments"),where("videoId","==",id),limit(300)),async s=>{
    CM=s.docs.map(d=>({id:d.id,...d.data()}));
    const u=auth.currentUser;
    if(u)await Promise.all(CM.slice(0,80).filter(c=>MY[c.id]===undefined).map(async c=>{
      try{const r=await getDoc(doc(db,"comments",c.id,"reactions",u.uid));MY[c.id]=r.exists()?(r.data().type||""):""}catch(_){MY[c.id]=""}
    }));
    drawComments();
  },()=>{el("cmHead").textContent="Comments";el("comments").innerHTML='<div class="msg" style="padding:16px">কমেন্ট দেখতে সাইন-ইন করুন</div>'});
}
function cHTML(c,reply){
  const n=c.name||c.userName||"User",p=c.photo||c.userPhoto||"",me=auth.currentUser?.uid,mine=MY[c.id]||"";
  const canDel=me&&(c.ownerUid===me||c.videoOwnerUid===me||v?.ownerUid===me);
  return `<div class="cm ${reply?"rp":""}" data-cid="${safe(c.id)}"><div class="avatar">${p?`<img src="${safe(p)}" alt="">`:safe(n[0])}</div><div class="cmb"><div class="who">${safe(n)}<span>${safe(timeAgo(c))}</span></div><p>${safe(c.text)}</p>
<div class="cm-act"><button data-a="like" class="${mine==="like"?"on":""}">👍 ${Number(c.likes)||""}</button><button data-a="dislike" class="${mine==="dislike"?"on":""}">👎</button>${reply?"":'<button data-a="reply">Reply</button>'}${canDel?'<button data-a="del">🗑</button>':""}<button data-a="rep">⚑</button></div>
<div class="rbox" hidden><input placeholder="Reply..." maxlength="2000"><button class="go" data-a="send">Send</button></div></div></div>`;
}
function drawComments(){
  const top=CM.filter(c=>!c.parentId).sort((a,b)=>cms(b)-cms(a));
  const rep={};CM.filter(c=>c.parentId).sort((a,b)=>cms(a)-cms(b)).forEach(c=>(rep[c.parentId]=rep[c.parentId]||[]).push(c));
  el("cmHead").textContent=CM.length+" Comments";
  el("comments").innerHTML=top.map(c=>cHTML(c,false)+((rep[c.id]||[]).length?`<div class="replies">${rep[c.id].map(r=>cHTML(r,true)).join("")}</div>`:"")).join("");
}
async function react(c,type){
  const u=auth.currentUser,rref=doc(db,"comments",c.id,"reactions",u.uid),cref=doc(db,"comments",c.id);
  const cur=MY[c.id]||"",snap=await getDoc(cref),L=Number(snap.data().likes)||0,D=Number(snap.data().dislikes)||0;
  let nl=L,nd=D,next=type;const bt=writeBatch(db);
  if(cur===type){next="";if(type==="like")nl=L-1;else nd=D-1;bt.delete(rref)}
  else{if(cur==="like")nl=L-1;if(cur==="dislike")nd=D-1;if(type==="like")nl++;else nd++;bt.set(rref,{type})}
  bt.update(cref,{likes:Math.max(0,nl),dislikes:Math.max(0,nd)});
  await bt.commit();MY[c.id]=next;
}
el("comments").addEventListener("click",async e=>{
  const bn=e.target.closest("button[data-a]");if(!bn)return;
  const row=bn.closest(".cm"),cid=row.dataset.cid,c=CM.find(x=>x.id===cid),a=bn.dataset.a;
  if(!c)return;
  if(a==="reply"){const rb=row.querySelector(".rbox");rb.hidden=!rb.hidden;return}
  if(!await need())return;
  try{
    if(a==="like"||a==="dislike"){await react(c,a);drawComments()}
    if(a==="send"){const inp=row.querySelector(".rbox input"),t=inp.value.trim();if(!t)return;await addDoc(collection(db,"comments"),mkComment(t,c.parentId||c.id));inp.value=""}
    if(a==="del"){
      if(!confirm("এই কমেন্ট মুছবেন?"))return;
      const bt=writeBatch(db);bt.delete(doc(db,"comments",cid));
      CM.filter(x=>x.parentId===cid).forEach(r=>bt.delete(doc(db,"comments",r.id)));
      await bt.commit();
    }
    if(a==="rep"){
      const r=await askReason("কমেন্ট রিপোর্ট");if(!r)return;
      await addDoc(collection(db,"commentReports"),{reporterUid:auth.currentUser.uid,commentId:cid,videoId:id,text:String(c.text||"").slice(0,200),reason:r,createdAt:serverTimestamp()});
      alert("রিপোর্ট জমা হয়েছে, ধন্যবাদ");
    }
  }catch(err){alert("সম্পন্ন হয়নি: "+(err.code||err.message))}
});

/* ---------- RELATED ---------- */
onSnapshot(query(collection(db,"videos"),where("visibility","==","public"),limit(30)),async s=>{
  const list=s.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.id!==id&&x.visibility==="public"&&typeof x.videoUrl==="string");
  const find=await loadStatsMap("video");
  NEXT=(v&&list.find(x=>x.category&&x.category===v.category))||list[0]||null;
  el("related").innerHTML=`<div class="ap"><b>Up next</b><label>Autoplay <input type="checkbox" id="apT" ${AP?"checked":""}></label></div>`+list.map(x=>`<div class="rel"><a class="thumb" href="watch.html?id=${safe(x.id)}">${x.thumbnailUrl?`<img src="${safe(x.thumbnailUrl)}" loading="lazy" alt="">`:`<div class="noimg">▶</div>`}${x.durationMs?`<span class="duration">${safe(duration(x.durationMs))}</span>`:""}</a>
<div class="v-text"><a class="v-title" href="watch.html?id=${safe(x.id)}">${safe(titleOf(x))}</a><div class="v-meta">${safe(x.channelName||"BChitro")}<br>${safe(find(x)?fmtViews(find(x).views):(x.views||"0 views"))} • ${safe(timeAgo(x))}</div></div></div>`).join("");
});

el("related").addEventListener("change",e=>{if(e.target.id==="apT"){AP=e.target.checked;try{localStorage.setItem("bc_ap",AP?"1":"0")}catch(_){}}});
;el("comments").innerHTML='<div class="msg" style="padding:16px">কমেন্ট দেখতে সাইন-ইন করুন</div>'});
}
function cHTML(c,reply){
  const n=c.name||c.userName||"User",p=c.photo||c.userPhoto||"",me=auth.currentUser?.uid,mine=MY[c.id]||"";
  const canDel=me&&(c.ownerUid===me||c.videoOwnerUid===me||v?.ownerUid===me);
  return `<div class="cm ${reply?"rp":""}" data-cid="${safe(c.id)}"><div class="avatar">${p?`<img src="${safe(p)}" alt="">`:safe(n[0])}</div><div class="cmb"><div class="who">${safe(n)}<span>${safe(timeAgo(c))}</span></div><p>${safe(c.text)}</p>
<div class="cm-act"><button data-a="like" class="${mine==="like"?"on":""}">👍 ${Number(c.likes)||""}</button><button data-a="dislike" class="${mine==="dislike"?"on":""}">👎</button>${reply?"":'<button data-a="reply">Reply</button>'}${canDel?'<button data-a="del">🗑</button>':""}<button data-a="rep">⚑</button></div>
<div class="rbox" hidden><input placeholder="Reply..." maxlength="2000"><button class="go" data-a="send">Send</button></div></div></div>`;
}
function drawComments(){
  const top=CM.filter(c=>!c.parentId).sort((a,b)=>cms(b)-cms(a));
  const rep={};CM.filter(c=>c.parentId).sort((a,b)=>cms(a)-cms(b)).forEach(c=>(rep[c.parentId]=rep[c.parentId]||[]).push(c));
  el("cmHead").textContent=CM.length+" Comments";
  el("comments").innerHTML=top.map(c=>cHTML(c,false)+((rep[c.id]||[]).length?`<div class="replies">${rep[c.id].map(r=>cHTML(r,true)).join("")}</div>`:"")).join("");
}
async function react(c,type){
  const u=auth.currentUser,rref=doc(db,"comments",c.id,"reactions",u.uid),cref=doc(db,"comments",c.id);
  const cur=MY[c.id]||"",snap=await getDoc(cref),L=Number(snap.data().likes)||0,D=Number(snap.data().dislikes)||0;
  let nl=L,nd=D,next=type;const bt=writeBatch(db);
  if(cur===type){next="";if(type==="like")nl=L-1;else nd=D-1;bt.delete(rref)}
  else{if(cur==="like")nl=L-1;if(cur==="dislike")nd=D-1;if(type==="like")nl++;else nd++;bt.set(rref,{type})}
  bt.update(cref,{likes:Math.max(0,nl),dislikes:Math.max(0,nd)});
  await bt.commit();MY[c.id]=next;
}
el("comments").addEventListener("click",async e=>{
  const bn=e.target.closest("button[data-a]");if(!bn)return;
  const row=bn.closest(".cm"),cid=row.dataset.cid,c=CM.find(x=>x.id===cid),a=bn.dataset.a;
  if(!c)return;
  if(a==="reply"){const rb=row.querySelector(".rbox");rb.hidden=!rb.hidden;return}
  if(!await need())return;
  try{
    if(a==="like"||a==="dislike"){await react(c,a);drawComments()}
    if(a==="send"){const inp=row.querySelector(".rbox input"),t=inp.value.trim();if(!t)return;await addDoc(collection(db,"comments"),mkComment(t,c.parentId||c.id));inp.value=""}
    if(a==="del"){
      if(!confirm("এই কমেন্ট মুছবেন?"))return;
      const bt=writeBatch(db);bt.delete(doc(db,"comments",cid));
      CM.filter(x=>x.parentId===cid).forEach(r=>bt.delete(doc(db,"comments",r.id)));
      await bt.commit();
    }
    if(a==="rep"){
      const r=await askReason("কমেন্ট রিপোর্ট");if(!r)return;
      await addDoc(collection(db,"commentReports"),{reporterUid:auth.currentUser.uid,commentId:cid,videoId:id,text:String(c.text||"").slice(0,200),reason:r,createdAt:serverTimestamp()});
      alert("রিপোর্ট জমা হয়েছে, ধন্যবাদ");
    }
  }catch(err){alert("সম্পন্ন হয়নি: "+(err.code||err.message))}
});

/* ---------- RELATED ---------- */
onSnapshot(query(collection(db,"videos"),where("visibility","==","public"),limit(30)),async s=>{
  const list=s.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.id!==id&&x.visibility==="public"&&typeof x.videoUrl==="string");
  const find=await loadStatsMap("video");
  NEXT=(v&&list.find(x=>x.category&&x.category===v.category))||list[0]||null;
  el("related").innerHTML=`<div class="ap"><b>Up next</b><label>Autoplay <input type="checkbox" id="apT" ${AP?"checked":""}></label></div>`+list.map(x=>`<div class="rel"><a class="thumb" href="watch.html?id=${safe(x.id)}">${x.thumbnailUrl?`<img src="${safe(x.thumbnailUrl)}" loading="lazy" alt="">`:`<div class="noimg">▶</div>`}${x.durationMs?`<span class="duration">${safe(duration(x.durationMs))}</span>`:""}</a>
<div class="v-text"><a class="v-title" href="watch.html?id=${safe(x.id)}">${safe(titleOf(x))}</a><div class="v-meta">${safe(x.channelName||"BChitro")}<br>${safe(find(x)?fmtViews(find(x).views):(x.views||"0 views"))} • ${safe(timeAgo(x))}</div></div></div>`).join("");
});

el("related").addEventListener("change",e=>{if(e.target.id==="apT"){AP=e.target.checked;try{localStorage.setItem("bc_ap",AP?"1":"0")}catch(_){}}});
,mine=MY[c.id]||"";
  const canDel=me&&(c.ownerUid===me||c.videoOwnerUid===me||v?.ownerUid===me);
  return `<div class="cm ${reply?"rp":""}" data-cid="${safe(c.id)}"><div class="avatar">${p?`<img src="${safe(p)}" alt="">`:safe(n[0])}</div><div class="cmb"><div class="who">${safe(n)}<span>${safe(timeAgo(c))}</span></div><p>${safe(c.text)}</p>
<div class="cm-act"><button data-a="like" class="${mine==="like"?"on":""}">👍 ${Number(c.likes)||""}</button><button data-a="dislike" class="${mine==="dislike"?"on":""}">👎</button>${reply?"":'<button data-a="reply">Reply</button>'}${canDel?'<button data-a="del">🗑</button>':""}<button data-a="rep">⚑</button></div>
<div class="rbox" hidden><input placeholder="Reply..." maxlength="2000"><button class="go" data-a="send">Send</button></div></div></div>`;
}
function drawComments(){
  const top=CM.filter(c=>!c.parentId).sort((a,b)=>cms(b)-cms(a));
  const rep={};CM.filter(c=>c.parentId).sort((a,b)=>cms(a)-cms(b)).forEach(c=>(rep[c.parentId]=rep[c.parentId]||[]).push(c));
  el("cmHead").textContent=CM.length+" Comments";
  el("comments").innerHTML=top.map(c=>cHTML(c,false)+((rep[c.id]||[]).length?`<div class="replies">${rep[c.id].map(r=>cHTML(r,true)).join("")}</div>`:"")).join("");
}
async function react(c,type){
  const u=auth.currentUser,rref=doc(db,"comments",c.id,"reactions",u.uid),cref=doc(db,"comments",c.id);
  const cur=MY[c.id]||"",snap=await getDoc(cref),L=Number(snap.data().likes)||0,D=Number(snap.data().dislikes)||0;
  let nl=L,nd=D,next=type;const bt=writeBatch(db);
  if(cur===type){next="";if(type==="like")nl=L-1;else nd=D-1;bt.delete(rref)}
  else{if(cur==="like")nl=L-1;if(cur==="dislike")nd=D-1;if(type==="like")nl++;else nd++;bt.set(rref,{type})}
  bt.update(cref,{likes:Math.max(0,nl),dislikes:Math.max(0,nd)});
  await bt.commit();MY[c.id]=next;
}
el("comments").addEventListener("click",async e=>{
  const bn=e.target.closest("button[data-a]");if(!bn)return;
  const row=bn.closest(".cm"),cid=row.dataset.cid,c=CM.find(x=>x.id===cid),a=bn.dataset.a;
  if(!c)return;
  if(a==="reply"){const rb=row.querySelector(".rbox");rb.hidden=!rb.hidden;return}
  if(!await need())return;
  try{
    if(a==="like"||a==="dislike"){await react(c,a);drawComments()}
    if(a==="send"){const inp=row.querySelector(".rbox input"),t=inp.value.trim();if(!t)return;await addDoc(collection(db,"comments"),mkComment(t,c.parentId||c.id));inp.value=""}
    if(a==="del"){
      if(!confirm("এই কমেন্ট মুছবেন?"))return;
      const bt=writeBatch(db);bt.delete(doc(db,"comments",cid));
      CM.filter(x=>x.parentId===cid).forEach(r=>bt.delete(doc(db,"comments",r.id)));
      await bt.commit();
    }
    if(a==="rep"){
      const r=await askReason("কমেন্ট রিপোর্ট");if(!r)return;
      await addDoc(collection(db,"commentReports"),{reporterUid:auth.currentUser.uid,commentId:cid,videoId:id,text:String(c.text||"").slice(0,200),reason:r,createdAt:serverTimestamp()});
      alert("রিপোর্ট জমা হয়েছে, ধন্যবাদ");
    }
  }catch(err){alert("সম্পন্ন হয়নি: "+(err.code||err.message))}
});

/* ---------- RELATED ---------- */
onSnapshot(query(collection(db,"videos"),where("visibility","==","public"),limit(30)),async s=>{
  const list=s.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.id!==id&&x.visibility==="public"&&typeof x.videoUrl==="string");
  const find=await loadStatsMap("video");
  NEXT=(v&&list.find(x=>x.category&&x.category===v.category))||list[0]||null;
  el("related").innerHTML=`<div class="ap"><b>Up next</b><label>Autoplay <input type="checkbox" id="apT" ${AP?"checked":""}></label></div>`+list.map(x=>`<div class="rel"><a class="thumb" href="watch.html?id=${safe(x.id)}">${x.thumbnailUrl?`<img src="${safe(x.thumbnailUrl)}" loading="lazy" alt="">`:`<div class="noimg">▶</div>`}${x.durationMs?`<span class="duration">${safe(duration(x.durationMs))}</span>`:""}</a>
<div class="v-text"><a class="v-title" href="watch.html?id=${safe(x.id)}">${safe(titleOf(x))}</a><div class="v-meta">${safe(x.channelName||"BChitro")}<br>${safe(find(x)?fmtViews(find(x).views):(x.views||"0 views"))} • ${safe(timeAgo(x))}</div></div></div>`).join("");
});

el("related").addEventListener("change",e=>{if(e.target.id==="apT"){AP=e.target.checked;try{localStorage.setItem("bc_ap",AP?"1":"0")}catch(_){}}});
,mine=MY[c.id]||"";
  const canDel=me&&(c.ownerUid===me||c.videoOwnerUid===me||v?.ownerUid===me);
  return `<div class="cm ${reply?"rp":""}" data-cid="${safe(c.id)}"><div class="avatar">${p?`<img src="${safe(p)}" alt="">`:safe(n[0])}</div><div class="cmb"><div class="who">${safe(n)}<span>${safe(timeAgo(c))}</span></div><p>${safe(c.text)}</p>
<div class="cm-act"><button data-a="like" class="${mine==="like"?"on":""}">👍 ${Number(c.likes)||""}</button><button data-a="dislike" class="${mine==="dislike"?"on":""}">👎</button>${reply?"":'<button data-a="reply">Reply</button>'}${canDel?'<button data-a="del">🗑</button>':""}<button data-a="rep">⚑</button></div>
<div class="rbox" hidden><input placeholder="Reply..." maxlength="2000"><button class="go" data-a="send">Send</button></div></div></div>`;
}
function drawComments(){
  const top=CM.filter(c=>!c.parentId).sort((a,b)=>cms(b)-cms(a));
  const rep={};CM.filter(c=>c.parentId).sort((a,b)=>cms(a)-cms(b)).forEach(c=>(rep[c.parentId]=rep[c.parentId]||[]).push(c));
  el("cmHead").textContent=CM.length+" Comments";
  el("comments").innerHTML=top.map(c=>cHTML(c,false)+((rep[c.id]||[]).length?`<div class="replies">${rep[c.id].map(r=>cHTML(r,true)).join("")}</div>`:"")).join("");
}
async function react(c,type){
  const u=auth.currentUser,rref=doc(db,"comments",c.id,"reactions",u.uid),cref=doc(db,"comments",c.id);
  const cur=MY[c.id]||"",snap=await getDoc(cref),L=Number(snap.data().likes)||0,D=Number(snap.data().dislikes)||0;
  let nl=L,nd=D,next=type;const bt=writeBatch(db);
  if(cur===type){next="";if(type==="like")nl=L-1;else nd=D-1;bt.delete(rref)}
  else{if(cur==="like")nl=L-1;if(cur==="dislike")nd=D-1;if(type==="like")nl++;else nd++;bt.set(rref,{type})}
  bt.update(cref,{likes:Math.max(0,nl),dislikes:Math.max(0,nd)});
  await bt.commit();MY[c.id]=next;
}
el("comments").addEventListener("click",async e=>{
  const bn=e.target.closest("button[data-a]");if(!bn)return;
  const row=bn.closest(".cm"),cid=row.dataset.cid,c=CM.find(x=>x.id===cid),a=bn.dataset.a;
  if(!c)return;
  if(a==="reply"){const rb=row.querySelector(".rbox");rb.hidden=!rb.hidden;return}
  if(!await need())return;
  try{
    if(a==="like"||a==="dislike"){await react(c,a);drawComments()}
    if(a==="send"){const inp=row.querySelector(".rbox input"),t=inp.value.trim();if(!t)return;await addDoc(collection(db,"comments"),mkComment(t,c.parentId||c.id));inp.value=""}
    if(a==="del"){
      if(!confirm("এই কমেন্ট মুছবেন?"))return;
      const bt=writeBatch(db);bt.delete(doc(db,"comments",cid));
      CM.filter(x=>x.parentId===cid).forEach(r=>bt.delete(doc(db,"comments",r.id)));
      await bt.commit();
    }
    if(a==="rep"){
      const r=await askReason("কমেন্ট রিপোর্ট");if(!r)return;
      await addDoc(collection(db,"commentReports"),{reporterUid:auth.currentUser.uid,commentId:cid,videoId:id,text:String(c.text||"").slice(0,200),reason:r,createdAt:serverTimestamp()});
      alert("রিপোর্ট জমা হয়েছে, ধন্যবাদ");
    }
  }catch(err){alert("সম্পন্ন হয়নি: "+(err.code||err.message))}
});

/* ---------- RELATED ---------- */
onSnapshot(query(collection(db,"videos"),where("visibility","==","public"),limit(30)),async s=>{
  const list=s.docs.map(d=>({id:d.id,...d.data()})).filter(x=>x.id!==id&&x.visibility==="public"&&typeof x.videoUrl==="string");
  const find=await loadStatsMap("video");
  NEXT=(v&&list.find(x=>x.category&&x.category===v.category))||list[0]||null;
  el("related").innerHTML=`<div class="ap"><b>Up next</b><label>Autoplay <input type="checkbox" id="apT" ${AP?"checked":""}></label></div>`+list.map(x=>`<div class="rel"><a class="thumb" href="watch.html?id=${safe(x.id)}">${x.thumbnailUrl?`<img src="${safe(x.thumbnailUrl)}" loading="lazy" alt="">`:`<div class="noimg">▶</div>`}${x.durationMs?`<span class="duration">${safe(duration(x.durationMs))}</span>`:""}</a>
<div class="v-text"><a class="v-title" href="watch.html?id=${safe(x.id)}">${safe(titleOf(x))}</a><div class="v-meta">${safe(x.channelName||"BChitro")}<br>${safe(find(x)?fmtViews(find(x).views):(x.views||"0 views"))} • ${safe(timeAgo(x))}</div></div></div>`).join("");
});

el("related").addEventListener("change",e=>{if(e.target.id==="apT"){AP=e.target.checked;try{localStorage.setItem("bc_ap",AP?"1":"0")}catch(_){}}});
