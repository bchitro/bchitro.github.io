// শেয়ার লিংকের কোড - অ্যাপের নিয়মে: SHA-256 এর প্রথম ১০ অক্ষর
// ভিডিও: v | চ্যানেল | আসল শিরোনাম | আপলোডের তারিখ     শর্টস: s | চ্যানেল | আসল শিরোনাম
export async function sha10(s){
  const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,"0")).join("").slice(0,10);
}
export const codeSrc=(kind,v)=>kind==="short"
  ?["s",v.channelName||"",v.title||""].join(" | ")
  :["v",v.channelName||"",v.title||"",v.uploadTime||""].join(" | ");
export const shareCode=(kind,v)=>sha10(codeSrc(kind,v));
export async function shareUrl(kind,v){
  return location.origin+"/"+(kind==="short"?"shorts":"watch")+"/"+await shareCode(kind,v);
}
