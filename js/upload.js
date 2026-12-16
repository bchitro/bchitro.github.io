import {app,db,auth,provider,signInWithPopup,onAuthStateChanged,NOAV} from "./firebase.js";
import {collection,addDoc,serverTimestamp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {getStorage,ref,uploadBytesResumable,getDownloadURL} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";
const el=id=>document.getElementById(id);
const storage=getStorage(app);
let file=null,thumbBlob=null,durationMs=0,kind="videos",task=null,previewUrl=null;
const show=id=>["stLogin","stPick","stForm","stProg","stDone"].forEach(s=>el(s).hidden=s!==id);

el("me").src=NOAV;
onAuthStateChanged(auth,u=>{
  el("me").src=u?.photoURL||NOAV;
  if(el("stProg").hidden&&el("stDone").hidden&&el("stForm").hidden)show(u?"stPick":"stLogin");
});
el("loginBtn").onclick=async()=>{provider.setCustomParameters({prompt:"select_account"});try{await signInWithPopup(auth,provider)}catch(_){}};

/* ---------- ফাইল বাছাই ---------- */
el("file").onchange=e=>pick(e.target.files[0]);
const drop=el("drop");
["dragover","dragenter"].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.add("over")}));
["dragleave","drop"].forEach(t=>drop.addEventListener(t,e=>{e.preventDefault();drop.classList.remove("over")}));
drop.addEventListener("drop",e=>pick(e.dataTransfer.files[0]));

function pick(f){
  if(!f)return;
  if(!f.type.startsWith("video/")){alert("শুধু ভিডিও ফাইল দিন");return}
  file=f;thumbBlob=null;
  if(previewUrl)URL.revokeObjectURL(previewUrl);
  previewUrl=URL.createObjectURL(f);
  const v=el("pv");v.src=previewUrl;
  el("title").value=f.name.replace(/\.[^.]+$/,"").replace(/[_-]+/g," ");
  el("err").textContent="";
  v.onloadedmetadata=()=>{
    durationMs=Math.round(v.duration*1000);
    const portrait=v.videoHeight>v.videoWidth;
    setKind(portrait&&v.duration<=60?"shorts":"videos");
    el("kind").textContent=`⏱ ${fmt(durationMs)} • ${v.videoWidth}×${v.videoHeight} • ${(f.size/1048576).toFixed(1)} MB`;
    v.currentTime=Math.min(1,v.duration/2);
  };
  v.onseeked=()=>{if(!thumbBlob)capture(v)};
  show("stForm");
}
const fmt=ms=>{const s=Math.floor(ms/1000);return Math.floor(s/60)+":"+String(s%60).padStart(2,"0")};
function capture(v){
  const w=Math.min(v.videoWidth,720),h=Math.round(w*v.videoHeight/v.videoWidth);
  const c=document.createElement("canvas");c.width=w;c.height=h;
  c.getContext("2d").drawImage(v,0,0,w,h);
  c.toBlob(b=>{if(b){thumbBlob=b;el("thImg").src=URL.createObjectURL(b)}},"image/jpeg",.8);
}
el("thFile").onchange=e=>{const f=e.target.files[0];if(f){thumbBlob=f;el("thImg").src=URL.createObjectURL(f)}};
function setKind(k){kind=k;el("kV").classList.toggle("on",k==="videos");el("kS").classList.toggle("on",k==="shorts")}
el("kV").onclick=()=>setKind("videos");el("kS").onclick=()=>setKind("shorts");
el("cancel").onclick=()=>{file=null;el("file").value="";show("stPick")};

/* ---------- আপলোড ---------- */
function put(path,blob,type,onP){
  return new Promise((res,rej)=>{
    const t=uploadBytesResumable(ref(storage,path),blob,{contentType:type});
    task=t;
    t.on("state_changed",s=>onP?.(s.bytesTransferred/s.totalBytes),rej,async()=>res(await getDownloadURL(t.snapshot.ref)));
  });
}
el("publish").onclick=async()=>{
  const u=auth.currentUser;
  if(!u){show("stLogin");return}
  const title=el("title").value.trim();
  if(!title){el("err").textContent="টাইটেল লিখুন";return}
  if(!file)return;
  show("stProg");el("pFill").style.width="0";el("pPct").textContent="0%";
  const ts=Date.now(),clean=file.name.replace(/[^\w.-]+/g,"_");
  try{
    let thumbnailUrl="";
    if(thumbBlob){el("pTxt").textContent="থাম্বনেইল আপলোড হচ্ছে...";thumbnailUrl=await put(`thumbs/${u.uid}/${ts}.jpg`,thumbBlob,thumbBlob.type||"image/jpeg")}
    el("pTxt").textContent="ভিডিও আপলোড হচ্ছে...";
    const videoUrl=await put(`${kind}/${u.uid}/${ts}_${clean}`,file,file.type,p=>{const n=Math.round(p*100);el("pFill").style.width=n+"%";el("pPct").textContent=n+"%"});
    el("pTxt").textContent="সেভ হচ্ছে...";
    const d=await addDoc(collection(db,kind),{
      title,description:el("desc").value.trim(),category:el("cat").value,visibility:el("vis").value,
      videoUrl,thumbnailUrl,durationMs,ownerUid:u.uid,uid:u.uid,channelName:u.displayName||"BChitro",channelPhoto:u.photoURL||"",
      views:"0 views",likes:0,createdAt:serverTimestamp()
    });
    el("viewBtn").href=(kind==="shorts"?"shorts.html":"watch.html")+"?id="+d.id;
    show("stDone");
  }catch(e){
    if(e?.code==="storage/canceled"){show("stForm");return}
    show("stForm");
    el("err").textContent=(e?.code==="storage/unauthorized"||e?.code==="permission-denied")
      ?"অনুমতি নেই। Firebase Storage/Firestore rules ঠিক করতে হবে।":"আপলোড ব্যর্থ: "+(e?.code||e?.message||"অজানা সমস্যা");
  }
};
el("pCancel").onclick=()=>task?.cancel();
