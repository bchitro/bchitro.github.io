import {mountLayout,userReady,gate} from "./layout.js";
import {db,NOAV,safe} from "./firebase.js";
import {collection,query,where,limit,getDocs} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {publicVideos,statDocs,matchVideo,videoCard} from "./lists.js";
import {loadStatsMap} from "./engage.js";
mountLayout("you");
const main=document.getElementById("main"),u=await userReady();
if(!u)gate(main,"আপনার প্রোফাইল দেখতে সাইন-ইন করুন");
else{
  main.innerHTML=`<div class="you-head"><img src="${safe(u.photoURL||NOAV)}" alt=""><div><b>${safe(u.displayName||"User")}</b><small>${safe(u.email||"")}</small></div></div>
<div class="links"><a href="studio/index.html">≡ BChitro Studio</a><a href="history.html">🕘 History</a><a href="subscriptions.html">📺 Subscribed</a><a href="upload.html">➕ Upload</a></div>
<div class="sec2">👍 Liked videos</div><div id="liked"><div class="msg">Loading...</div></div>
<div style="padding:16px 12px"><button class="btn-b ghost" id="out">🚪 Sign Out</button></div>`;
  document.getElementById("out").onclick=()=>window.signOutUser();
  const box=document.getElementById("liked");
  try{
    const likes=(await getDocs(query(collection(db,"videoLikes"),where("uid","==",u.uid),limit(100)))).docs;
    const suf="_"+u.uid;
    const ids=likes.map(d=>d.data().videoId||(d.id.endsWith(suf)?d.id.slice(0,-suf.length):""));
    const [stats,vids,find]=await Promise.all([statDocs("videoStats",ids),publicVideos(),loadStatsMap("video")]);
    const list=[...new Set(stats.map(s=>matchVideo(s,vids)).filter(Boolean))];
    box.innerHTML=list.length?`<div class="video-grid">${list.map(v=>videoCard(v,find)).join("")}</div>`:'<div class="msg">এখনো কোনো ভিডিও লাইক করেননি</div>';
  }catch(e){box.innerHTML='<div class="msg">লাইক করা ভিডিও লোড করা যায়নি</div>'}
}
