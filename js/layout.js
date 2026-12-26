// নতুন পেজগুলোর কমন হেডার, মেনু, সাইডবার, অ্যাকাউন্ট
import {auth,provider,signInWithPopup,signOut,onAuthStateChanged,NOAV} from "./firebase.js";
const APK="https://drive.usercontent.google.com/u/0/uc?id=1L7tO661BiFiiKBYBJqRiUMvkHfMCd_WG&export=download";
export const userReady=()=>new Promise(res=>{const un=onAuthStateChanged(auth,u=>{un();res(u)})});
export function gate(el,text){
  el.innerHTML=`<div class="msg"><p style="margin-bottom:14px">${text}</p><button class="btn-b" id="gateBtn">Gmail দিয়ে ঢুকুন</button></div>`;
  el.querySelector("#gateBtn").onclick=async()=>{provider.setCustomParameters({prompt:"select_account"});try{await signInWithPopup(auth,provider);location.reload()}catch(_){}};
}
export function mountLayout(active,opt={}){
  const on=k=>active===k?"active":"";
  const q=(opt.q||"").replace(/"/g,"&quot;");
  document.body.insertAdjacentHTML("afterbegin",`
<header class="header">
  <div class="h-left"><button class="icon-btn" id="menuBtn" aria-label="Menu">☰</button><a href="index.html"><img src="logo.png" class="logo" alt="BChitro"></a></div>
  <div class="search-box"><form class="search-form" id="searchFormPc"><input id="searchPc" placeholder="Search" autocomplete="off" value="${q}"><button type="submit" aria-label="Search">🔍</button></form><button class="icon-btn mic" id="micBtn" aria-label="Voice search">🎤</button></div>
  <div class="h-right"><button class="icon-btn header-search-icon" id="openSearch" aria-label="Search">🔍</button><a href="upload.html" class="create-btn"><b>+</b> Create</a><button class="icon-btn bell" aria-label="Notifications">🔔</button><img id="userAvatar" alt="You"></div>
</header>
<div class="mobile-search" id="mobileSearch"><button class="icon-btn" id="closeSearch" aria-label="Back">←</button><form class="search-form" id="searchFormMobile"><input id="searchMobile" placeholder="Search" autocomplete="off" value="${q}"><button type="submit" aria-label="Search">🔍</button></form></div>
<div class="account-menu" id="accountMenu"><div class="acc-top"><img id="menuAvatar" alt=""><div><b id="menuName">Guest</b><div id="menuEmail" style="font-size:12px;color:#aaa">Not signed in</div></div></div>
<button onclick="switchAccount()">🔄 অন্য Gmail দিয়ে ঢুকুন</button><a href="studio/index.html"><button>≡ BChitro Studio</button></a><button onclick="signOutUser()">🚪 Sign Out</button><button onclick="toggleAccountMenu()">❌ বন্ধ করুন</button></div>
<nav class="sidebar" id="sidebar">
  <a href="index.html" class="${on("home")}"><span>🏠</span> Home</a><a href="shorts.html"><span>▶️</span> Shorts</a><a href="subscriptions.html" class="${on("subs")}"><span>📺</span> Subscribed</a><hr>
  <a href="you.html" class="${on("you")}"><span>👤</span> You</a><a href="history.html" class="${on("history")}"><span>🕘</span> History</a><hr>
  <a href="studio/index.html"><span>≡</span> Studio</a><a href="upload.html"><span>➕</span> Create</a><hr>
  <a class="apk" href="${APK}"><span>⬇️</span> Download Apk</a>
</nav><div class="scrim" id="scrim"></div>
<a class="download-apk" href="${APK}">Download Apk</a>`);
  const el=id=>document.getElementById(id);
document.querySelector(".bell")?.addEventListener("click",()=>{location.href="notifications.html"});
  el("userAvatar").src=NOAV;el("menuAvatar").src=NOAV;
  onAuthStateChanged(auth,u=>{el("userAvatar").src=u?.photoURL||NOAV;el("menuAvatar").src=u?.photoURL||NOAV;el("menuName").textContent=u?.displayName||(u?"User":"Guest");el("menuEmail").textContent=u?.email||"Not signed in"});
  window.toggleAccountMenu=()=>{const m=el("accountMenu");if(m.classList.contains("show")){m.classList.remove("show");return}if(!auth.currentUser){switchAccount();return}m.classList.add("show")};
  window.switchAccount=async()=>{provider.setCustomParameters({prompt:"select_account"});try{await signInWithPopup(auth,provider);el("accountMenu").classList.remove("show")}catch(e){}};
  window.signOutUser=async()=>{await signOut(auth);location.reload()};
  el("userAvatar").addEventListener("click",e=>{e.stopPropagation();toggleAccountMenu()});
  document.addEventListener("click",e=>{if(!e.target.closest("#accountMenu"))el("accountMenu").classList.remove("show")});
  const sb=el("sidebar"),sc=el("scrim");
  el("menuBtn").onclick=()=>{sb.classList.toggle("open");sc.classList.toggle("show")};
  sc.onclick=()=>{sb.classList.remove("open");sc.classList.remove("show")};
  el("openSearch").onclick=()=>{el("mobileSearch").classList.add("show");el("searchMobile").focus()};
  el("closeSearch").onclick=()=>el("mobileSearch").classList.remove("show");
  const go=s=>{s=s.trim();location.href="search.html"+(s?"?q="+encodeURIComponent(s):"")};
  el("searchFormPc").addEventListener("submit",e=>{e.preventDefault();go(el("searchPc").value)});
  el("searchFormMobile").addEventListener("submit",e=>{e.preventDefault();go(el("searchMobile").value)});
  el("micBtn").onclick=()=>{const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){alert("এই ব্রাউজারে ভয়েস সার্চ নেই");return}const r=new SR();r.lang="bn-BD";r.onresult=e=>go(e.results[0][0].transcript);r.start()};
}
