// Studio এর কমন অংশ: হেডার, সাইডবার, সাইন-ইন চেক
import {auth,provider,signInWithPopup,onAuthStateChanged,NOAV,safe} from "../js/firebase.js";
export {safe};
export function start(active){
  const on=k=>active===k?"on":"";
  document.body.insertAdjacentHTML("afterbegin",`
<header class="top"><button class="ib" id="mb" aria-label="Menu">☰</button><a href="../index.html"><img src="../logo.png" class="logo" alt="BChitro"></a><b class="st">Studio</b><span class="sp"></span><a class="btn" href="../upload.html">+ Create</a><img id="av" class="me" alt=""></header>
<nav class="side" id="side"><a href="index.html" class="${on("home")}">📊 Dashboard</a><a href="content.html" class="${on("content")}">🎬 Content</a><a href="comments.html" class="${on("comments")}">💬 Comments</a><a href="analytics.html" class="${on("analytics")}">📈 Analytics</a><a href="channel.html" class="${on("channel")}">⚙️ Channel</a><hr><a href="../index.html">🏠 BChitro Home</a><a href="../upload.html">⬆️ Upload</a><a class="apk" href="https://drive.usercontent.google.com/u/0/uc?id=1L7tO661BiFiiKBYBJqRiUMvkHfMCd_WG&export=download">⬇️ Download Apk</a></nav>
<div id="scrim"></div><main class="main" id="main"></main>`);
  const side=document.getElementById("side"),scrim=document.getElementById("scrim");
  document.getElementById("mb").onclick=()=>{side.classList.toggle("open");scrim.classList.toggle("show")};
  scrim.onclick=()=>{side.classList.remove("open");scrim.classList.remove("show")};
  const av=document.getElementById("av");av.src=NOAV;
  return new Promise(res=>{
    let done=false;
    onAuthStateChanged(auth,u=>{
      av.src=u?.photoURL||NOAV;
      if(u){if(!done){done=true;res(u)}return}
      document.getElementById("main").innerHTML='<div class="msg"><p style="margin-bottom:14px">Studio ব্যবহার করতে সাইন-ইন করুন</p><button class="btn" id="gate">Gmail দিয়ে ঢুকুন</button></div>';
      document.getElementById("gate").onclick=async()=>{provider.setCustomParameters({prompt:"select_account"});try{await signInWithPopup(auth,provider)}catch(_){}};
    });
  });
}
