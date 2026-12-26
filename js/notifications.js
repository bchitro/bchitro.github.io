import {mountLayout,userReady,gate} from "./layout.js";
import {db,safe,timeAgo} from "./firebase.js";
import {collection,query,limit,getDocs} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
mountLayout("");
const main=document.getElementById("main"),u=await userReady();
if(!u)gate(main,"নোটিফিকেশন দেখতে সাইন-ইন করুন");
else{
  main.innerHTML='<div class="msg">Loading...</div>';
  let list=[];
  try{list=(await getDocs(query(collection(db,"announcements"),limit(50)))).docs.map(d=>({id:d.id,...d.data()}))}
  catch(e){main.innerHTML='<div class="msg">নোটিফিকেশন লোড করা যায়নি</div>';throw e}
  const ms=c=>c.createdAt?.toMillis?.()||0;
  list.sort((a,b)=>ms(b)-ms(a));
  const body=c=>c.message||c.body||c.text||c.description||c.content||"";
  const title=c=>c.title||c.heading||c.subject||"";
  const rest=c=>Object.entries(c).filter(([k,v])=>typeof v==="string"&&!/^(id|admin|uid|owner|created)/i.test(k)).map(([,v])=>v).join(" — ");
  main.innerHTML='<div class="pt">🔔 Notifications</div>'+(list.length?list.map(c=>{
    const t=title(c),b=body(c),f=(t||b)?"":rest(c);
    return `<div class="nt">${t?`<b>${safe(t)}</b>`:""}${b?`<p>${safe(b)}</p>`:""}${f?`<p>${safe(f)}</p>`:""}<small>${safe(timeAgo(c))}</small></div>`}).join(""):'<div class="msg">এখনো কোনো নোটিফিকেশন নেই</div>');
}
