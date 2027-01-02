// Only these exact static resources use the five-minute browser cache.
// Run --write after changing any one of them; the build rejects stale versions.
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const root=path.resolve(__dirname,"..");
const files=Object.freeze([
 "market.js","afriflow-profile.js","afriflow-admin-market.css","afriflow-admin-market.js",
 "afriflow-admin-profile.css","afriflow-admin-profile.js",
 "modules/collaboration/meetings.js","modules/collaboration/attendance.css"
]);
const version=bytes=>crypto.createHash("sha256").update(bytes).digest("hex").slice(0,16);
function references(file){
 const safe=file.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
 return new RegExp('((?:href|src)="\\./'+safe+'\\?v=)[A-Za-z0-9._-]+(")',"g");
}
function expectedHtml(html,readFile){
 let next=html;
 for(const f of files){
  const re=references(f);const matches=[...next.matchAll(re)];
  if(matches.length!==1)throw Error(f+": expected exactly one versioned reference");
  const v=version(readFile(f));
  next=next.replace(re,(_,prefix,suffix)=>prefix+v+suffix);
 }
 return next;
}
function verify(){
 const current=fs.readFileSync(path.join(root,"index.html"),"utf8");
 if(expectedHtml(current,f=>fs.readFileSync(path.join(root,f)))!==current)
  throw Error("Static asset version mismatch. Run node tools/version-cached-assets.cjs --write");
}
module.exports={files,version,expectedHtml,verify};
if(require.main===module){
 if(process.argv[2]==="--write"){
  const p=path.join(root,"index.html"),current=fs.readFileSync(p,"utf8");
  fs.writeFileSync(p,expectedHtml(current,f=>fs.readFileSync(path.join(root,f))));
 }
 verify();
 console.log("Versioned static assets verified.");
}
