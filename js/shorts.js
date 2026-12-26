import {db,auth,provider,signInWithPopup,onAuthStateChanged,safe,titleOf,timeAgo} from "./firebase.js";
import {collection,query,where,limit,getDocs,doc,getDoc,addDoc,onSnapshot,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {shareUrl,appIntent,isAndroid} from "./share.js";
import {loadStatsMap,setLike,recordView,myLikedShorts,fmtN} from "./engage.js";
const el=id=>document.getElementById(id);
const startId=new URLSearchParams(location.search).get("id");
const ls={get:k=>{try{return localStorage.getItem(k)}catch(_){return null}},set:(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(_){}}};
let list=[],muted=true,cur=null,unsub=null,findS=()=>null,likedSet=new Set(),seen=new Set();

async function refreshS(){
  findS=await loadStatsMap("short");
  likedSet=await myLikedShorts();
}
(async()=>{
  try{
    const s=await getDocs(query(collection(db,"shorts"),where("visibility","==","public"),limit(30)));
    list=s.docs.map(d=>({id:d.id,...d.data()})).filter(v=>v.visibility==="public"&&typeof v.videoUrl==="string");
    if(startId){
      const i=list.findIndex(x=>x.id===startId);
      if(i>0)list.unshift(list.splice(i,1)[0]);
      else if(i<0){try{const d=await getDoc(doc(db,"shorts",startId));if(d.exists()&&typeof d.data().videoUrl==="string")list.unshift({id:d.id,...d.data()})}catch(_){}}
    }
  }catch(e){el("feed").innerHTML='<div class="msg">Shorts লোড করা যায়নি</div>';return}
  if(!list.length){el("feed").innerHTML='<div class="msg">কোনো Shorts নেই</div>';return}
  await refreshS();render();
})();
onAuthStateChanged(auth,async()=>{
  if(!list.length)return;
  await refreshS();
  document.querySelectorAll(".slide").forEach(paint);
  if(cur)view(cur);
});

function btn(a,icon,label,on){return `<button data-a="${a}" class="${on?"on":""}"><i>${icon}</i><span>${label}</span></button>`}
function acts(v){
  const id=v.id,st=findS(v),likes=Number(st?.likes??v.likes)||0;
  return btn("like","👍",likes?fmtN(likes):"Like",!!st&&likedSet.has(st.id))+btn("dislike","👎","Dislike",ls.get("sdis:"+id)==="1")+btn("comment","💬","Comments")+btn("share","↗","Share");
}
function paint(slide){const v=list.find(x=>x.id===slide.dataset.id);if(v)slide.querySelector(".s-act").innerHTML=acts(v)}
function view(id){
  if(seen.has(id)||!auth.currentUser)return;
  const v=list.find(x=>x.id===id),st=v&&findS(v);if(!st)return;seen.add(id);
  recordView("short",st).then(ok=>{if(ok)st.views=(Number(st.views)||0)+1});
}
function render(){
  el("feed").innerHTML=list.map(v=>{
    const ch=v.channelName||"BChitro";
    return `<section class="slide" data-id="${safe(v.id)}"><div class="vwrap">
<video src="${safe(v.videoUrl)}" ${v.thumbnailUrl?`poster="${safe(v.thumbnailUrl)}"`:""} loop playsinline muted preload="metadata"></video>
<div class="pp">▶</div>
<div class="s-info"><a href="channel.html?name=${encodeURIComponent(ch)}">@${safe(ch)}</a><div class="s-title">${safe(titleOf(v))}</div>${isAndroid()?'<button class="oa" data-a="app">📱 অ্যাপে খুলুন</button>':""}</div>
<div class="s-act">${acts(v)}</div>
</div></section>`}).join("");
  const io=new IntersectionObserver(es=>es.forEach(e=>{
    const w=e.target.querySelector(".vwrap"),vi=e.target.querySelector("video");
    if(e.isIntersecting){
      cur=e.target.dataset.id;vi.muted=muted;vi.preload="auto";
      vi.play().then(()=>w.classList.remove("paused")).catch(()=>w.classList.add("paused"));
      history.replaceState(null,"","shorts.html?id="+cur);view(cur);
    }else{vi.pause();vi.currentTime=0;w.classList.remove("paused")}
  }),{root:el("feed"),threshold:.7});
  document.querySelectorAll(".slide").forEach(s=>io.observe(s));
}

/* tap = pause/play, বাটন */
el("feed").addEventListener("click",async e=>{
  const b=e.target.closest("button[data-a]");
  const slide=e.target.closest(".slide");if(!slide)return;
  const id=slide.dataset.id,v=list.find(x=>x.id===id);
  if(b){
    const a=b.dataset.a;
    if(a==="like"||a==="dislike"){
      if(!auth.currentUser){provider.setCustomParameters({prompt:"select_account"});try{await signInWithPopup(auth,provider)}catch(_){return}await refreshS()}
      const st=findS(v);
      try{
        if(a==="dislike"){
          const want=ls.get("sdis:"+id)!=="1";
          ls.set("sdis:"+id,want?"1":"");
          if(want&&st&&likedSet.has(st.id)){await setLike("short",st,false);likedSet.delete(st.id);st.likes=Math.max(0,(Number(st.likes)||0)-1)}
        }else{
          if(!st)throw new Error("এই Short-এর পরিসংখ্যান এখনো তৈরি হয়নি। আগে অ্যাপ থেকে একবার দেখুন বা লাইক দিন।");
          const want=!likedSet.has(st.id);
          await setLike("short",st,want);
          want?likedSet.add(st.id):likedSet.delete(st.id);
          st.likes=Math.max(0,(Number(st.likes)||0)+(want?1:-1));
          if(want)ls.set("sdis:"+id,"");
        }
      }catch(err){alert("সেভ হয়নি: "+(err.code||err.message))}
      paint(slide);
    }
    if(a==="app"){location.href=await appIntent("short",v);return}
    if(a==="comment")openSheet(id);
    if(a==="share"){let url=new URL("shorts.html?id="+id,location.href).href;try{url=await shareUrl("short",v)}catch(_){}
      if(navigator.share)navigator.share({title:titleOf(v),url}).catch(()=>{});else navigator.clipboard?.writeText(url).then(()=>{b.querySelector("span").textContent="Copied"})}
    return;
  }
  if(e.target.closest("a"))return;
  const vi=slide.querySelector("video"),w=slide.querySelector(".vwrap");
  if(vi.paused){vi.play();w.classList.remove("paused")}else{vi.pause();w.classList.add("paused")}
});
el("muteBtn").addEventListener("click",()=>{muted=!muted;el("muteBtn").textContent=muted?"🔇":"🔊";document.querySelectorAll("video").forEach(v=>v.muted=muted)});

/* comments (rules: top-level comments collection) */
const cms=c=>c.createdAt?.toMillis?.()||Date.now();
function openSheet(id){
  el("sheet").classList.add("show");el("shade").classList.add("show");el("shList").innerHTML="";
  unsub?.();
  unsub=onSnapshot(query(collection(db,"comments"),where("videoId","==",id),limit(100)),s=>{
    const l=s.docs.map(d=>d.data()).filter(c=>!c.parentId).sort((a,b)=>cms(b)-cms(a));
    el("shCount").textContent=l.length+" Comments";
    el("shList").innerHTML=l.map(c=>{const n=c.name||c.userName||"User",p=c.photo||c.userPhoto||"";return `<div class="c"><div class="av">${p?`<img src="${safe(p)}" alt="">`:safe(n[0])}</div><div><div class="w">${safe(n)}<span>${safe(timeAgo(c))}</span></div><p>${safe(c.text)}</p></div></div>`}).join("")||'<div class="msg" style="height:120px">কোনো কমেন্ট নেই</div>';
  },()=>{el("shCount").textContent="Comments";el("shList").innerHTML='<div class="msg" style="height:120px">কমেন্ট দেখতে সাইন-ইন করুন</div>'});
}
function closeSheet(){el("sheet").classList.remove("show");el("shade").classList.remove("show");unsub?.();unsub=null}
el("shClose").onclick=closeSheet;el("shade").onclick=closeSheet;
el("shInput").maxLength=2000;
el("shGo").onclick=async()=>{
  const text=el("shInput").value.trim();if(!text||!cur)return;
  if(!auth.currentUser){provider.setCustomParameters({prompt:"select_account"});try{await signInWithPopup(auth,provider)}catch(_){return}openSheet(cur)}
  const u=auth.currentUser,sv=list.find(x=>x.id===cur);
  try{await addDoc(collection(db,"comments"),{videoId:cur,type:"short",ownerUid:u.uid,videoOwnerUid:sv?.ownerUid||"",text,likes:0,dislikes:0,parentId:null,name:u.displayName||"User",photo:u.photoURL||"",createdAt:serverTimestamp()});el("shInput").value=""}
  catch(e){alert("কমেন্ট করা যায়নি: "+(e.code||e.message))}
};
