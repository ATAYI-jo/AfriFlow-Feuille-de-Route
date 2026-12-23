const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const crypto=require("node:crypto");
const read=f=>fs.readFileSync(path.join(__dirname,"..",f));
test("admin logo is smaller but retains the original size, frame schedule and loop",()=>{
 const asset=read("afriflow-accueil-mobile-hd.webp");
 assert.equal(asset.toString("ascii",0,4),"RIFF");assert.equal(asset.toString("ascii",8,12),"WEBP");
 assert.ok(asset.length<5628964);
 let width,height,loop,alpha=false;const durations=[];
 for(let pos=12;pos+8<=asset.length;){
  const chunk=asset.toString("ascii",pos,pos+4),size=asset.readUInt32LE(pos+4),p=pos+8;
  assert.ok(p+size<=asset.length);
  if(chunk==="VP8X"){width=1+asset.readUIntLE(p+4,3);height=1+asset.readUIntLE(p+7,3);alpha=!!(asset[p]&0x10);}
  if(chunk==="ANIM")loop=asset.readUInt16LE(p+4);
  if(chunk==="ANMF")durations.push(asset.readUIntLE(p+12,3));
  pos=p+size+(size%2);
 }
 assert.equal(width,560);assert.equal(height,460);assert.equal(alpha,true);
 assert.equal(loop,0);assert.equal(durations.length,212);
 assert.equal(durations.reduce((a,b)=>a+b,0),11792);
 assert.equal(crypto.createHash("sha256").update(durations.join(",")).digest("hex"),"6d4ab2d7aeeba90996e2638ec7c029aab1e2efa58a8c47a5ad0a46c371259fe8");
 const hash=crypto.createHash("sha256").update(asset).digest("hex").slice(0,10);
 assert.ok(read("afriflow-admin-profile.js").toString().includes('afriflow-accueil-mobile-hd.webp?v='+hash));
});
