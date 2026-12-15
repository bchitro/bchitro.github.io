// Firebase কনফিগ - একবারই এখানে, সব পেজ এখান থেকে import করবে
import {initializeApp} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {getFirestore} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {getAuth,GoogleAuthProvider,signInWithPopup,signOut,onAuthStateChanged} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
const firebaseConfig={apiKey:"AIzaSyDATIYzk0jvhOXiZvmYqm9TH2pD_-_JJeo",authDomain:"bchitro-app.firebaseapp.com",projectId:"bchitro-app",storageBucket:"bchitro-app.firebasestorage.app",messagingSenderId:"1062624749538",appId:"1:1062624749538:web:afce76a47133604a223bbb"};
export const app=initializeApp(firebaseConfig);
export const db=getFirestore(app);
export const auth=getAuth(app);
export const provider=new GoogleAuthProvider();
export {signInWithPopup,signOut,onAuthStateChanged};
export const NOAV="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="#3f3f3f"/><circle cx="20" cy="15" r="7" fill="#aaa"/><path d="M6 38c2-9 9-12 14-12s12 3 14 12z" fill="#aaa"/></svg>');
export const safe=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const titleOf=v=>v.customTitle?.trim()||v.title||"BChitro Video";
export const duration=ms=>{if(!ms||ms<=0)return"";const s=Math.floor(ms/1000),h=Math.floor(s/3600),m=Math.floor(s%3600/60),r=String(s%60).padStart(2,"0");return h?h+":"+String(m).padStart(2,"0")+":"+r:m+":"+r};
export const timeAgo=v=>{const d=v.createdAt?.toDate?.();if(!d)return"";const s=(Date.now()-d)/1000,u=[[31536000,"year"],[2592000,"month"],[604800,"week"],[86400,"day"],[3600,"hour"],[60,"minute"]];for(const[n,t]of u){const k=Math.floor(s/n);if(k>=1)return k+" "+t+(k>1?"s":"")+" ago"}return"Just now"};
