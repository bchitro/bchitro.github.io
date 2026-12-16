import {db,auth,provider,signInWithPopup,safe,titleOf,timeAgo} from "./firebase.js";
import {collection,query,where,limit,orderBy,getDocs,doc,getDoc,addDoc,onSnapshot,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
const el=id=>document.getElementById(id);
const startId=new URLSearchParams(location.search).get("id");
const ls={get:k=>{try{return localStorage.getItem(k)}catch(_){return null}},set:(k,v)=>{try{v?localStorage.setItem(k,v):localStorage.removeItem(k)}catch(_){}}};
let list=[],muted=true,cur=null,unsub=null;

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
  render();
})();

function btn(a,icon,label,on){return `<button data-a="${a}" class="${on?"on":""}"><i>${icon}</i><span>${label}</span></button>`}
function render(){
  el("feed").innerHTML=list.map(v=>{
    const st=ls.get("slike:"+v.id),likes=(Number(v.likes)||0)+(st==="like"?1:0),ch=v.channelName||"BChitro";
    return `<section class="slide" data-id="${safe(v.id)}"><div class="vwrap">
<video src="${safe(v.videoUrl)}" ${v.thumbnailUrl?`poster="${safe(v.thumbnailUrl)}"`:""} loop playsinline muted preload="metadata"></video>
<div class="pp">▶</div>
<div class="s-info"><a href="channel.html?name=${encodeURIComponent(ch)}">@${safe(ch)}</a><div class="s-title">${safe(titleOf(v))}</div></div>
<div class="s-act">${btn("like","👍",likes||"Like",st==="like")}${btn("dislike","👎","Dislike",st==="dislike")}${btn("comment","💬","Comments")}${btn("share","↗","Share")}</div>
</div></section>`}).join("");
  const io=new IntersectionObserver(es=>es.forEach(e=>{
    const w=e.target.querySelector(".vwrap"),vi=e.target.querySelector("video");
    if(e.isIntersecting){
      cur=e.target.dataset.id;vi.muted=muted;vi.preload="auto";
      vi.play().then(()=>w.classList.remove("paused")).catch(()=>w.classList.add("paused"));
      history.replaceState(null,"","shorts.html?id="+cur);
    }else{vi.pause();vi.currentTime=0;w.classList.remove("paused")}
  }),{root:el("feed"),threshold:.7});
  document.querySelectorAll(".slide").forEach(s=>io.observe(s));
}

/* tap = pause/play, বাটন */
el("feed").addEventListener("click",e=>{
  const b=e.target.closest("button[data-a]");
  const slide=e.target.closest(".slide");if(!slide)return;
  const id=slide.dataset.id,v=list.find(x=>x.id===id);
  if(b){
    const a=b.dataset.a;
    if(a==="like"||a==="dislike"){ls.set("slike:"+id,ls.get("slike:"+id)===a?"":a);const keep=el("feed").scrollTop;render();el("feed").scrollTop=keep}
    if(a==="comment")openSheet(id);
    if(a==="share"){const url=new URL("shorts.html?id="+id,location.href).href;
      if(navigator.share)navigator.share({title:titleOf(v),url}).catch(()=>{});else navigator.clipboard?.writeText(url).then(()=>{b.querySelector("span").textContent="Copied"})}
    return;
  }
  if(e.target.closest("a"))return;
  const vi=slide.querySelector("video"),w=slide.querySelector(".vwrap");
  if(vi.paused){vi.play();w.classList.remove("paused")}else{vi.pause();w.classList.add("paused")}
});
el("muteBtn").addEventListener("click",()=>{muted=!muted;el("muteBtn").textContent=muted?"🔇":"🔊";document.querySelectorAll("video").forEach(v=>v.muted=muted)});

/* comments */
function openSheet(id){
  el("sheet").classList.add("show");el("shade").classList.add("show");el("shList").innerHTML="";
  unsub?.();
  unsub=onSnapshot(query(collection(db,"shorts",id,"comments"),orderBy("createdAt","desc"),limit(50)),s=>{
    el("shCount").textContent=s.size+" Comments";
    el("shList").innerHTML=s.docs.map(d=>{const c=d.data();return `<div class="c"><div class="av">${c.photo?`<img src="${safe(c.photo)}" alt="">`:safe((c.name||"U")[0])}</div><div><div class="w">${safe(c.name||"User")}<span>${safe(timeAgo(c))}</span></div><p>${safe(c.text)}</p></div></div>`}).join("")||'<div class="msg" style="height:120px">কোনো কমেন্ট নেই</div>';
  },()=>{el("shCount").textContent="Comments"});
}
function closeSheet(){el("sheet").classList.remove("show");el("shade").classList.remove("show");unsub?.();unsub=null}
el("shClose").onclick=closeSheet;el("shade").onclick=closeSheet;
el("shGo").onclick=async()=>{
  const text=el("shInput").value.trim();if(!text||!cur)return;
  if(!auth.currentUser){provider.setCustomParameters({prompt:"select_account"});try{await signInWithPopup(auth,provider)}catch(_){return}}
  const u=auth.currentUser;
  try{await addDoc(collection(db,"shorts",cur,"comments"),{text,uid:u.uid,name:u.displayName||"User",photo:u.photoURL||"",createdAt:serverTimestamp()});el("shInput").value=""}
  catch(e){alert("কমেন্ট করা যায়নি। Firestore rules-এ shorts/comments অনুমতি দিতে হবে।")}
};
    
