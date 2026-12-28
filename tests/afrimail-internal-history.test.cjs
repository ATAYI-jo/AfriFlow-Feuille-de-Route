const test=require("node:test"),assert=require("node:assert/strict"),vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"../modules/messaging/internal-messaging.js"),"utf8");
const owner="test@example.com",other="other@example.com",suffix="1700000000000:abcd",urgentSuffix="1700000001000:efgh";
const base={from:other,to:owner,subject:"Test",body:"Texte <b>brut</b>",ts:1700000000000,read:false,att:suffix};
function fixture(overrides={}){
 let store=[
 {key:"msg:"+owner+":"+suffix,value:{...base}},
 {key:"msg:"+owner+":"+urgentSuffix,value:{...base,subject:"Urgent – test",ts:1700000001000,att:null}},
 {key:"msg:"+other+":"+suffix,value:{...base,to:other}},
 {key:"sent:"+owner+":"+suffix,value:{...base,from:owner,to:other,att:null,read:true}},
 {key:"att:"+suffix,value:{from:other,to:[owner],ts:base.ts,files:[{n:"doc.txt",s:3,t:"text/plain",d:"data:text/plain;base64,YWJj"}]}},
 ];
 if(overrides.store)store=overrides.store;
 let mutations=0,downloads=0,requests=[];
 const client={from(table){let query={select(){return query},like(k,p){requests.push(p);query.result=store.filter(x=>x.key.startsWith(p.slice(0,-1)));return query},order(){return query},limit(){return Promise.resolve({data:query.result,error:null})},eq(k,v){requests.push(v);query.result=store.find(x=>x.key===v);return query},maybeSingle(){if(overrides.switchOnRead)ctx.loggedUserEmail=other;return Promise.resolve({data:query.result,error:null})},insert(){mutations++;throw Error("write")},update(){mutations++;throw Error("write")}};return query}};
 const win={__sb:client,addEventListener(){}};
 const doc={addEventListener(){},createElement(){return {href:"",download:"",click(){downloads++},remove(){}}},body:{appendChild(){}}};
 const ctx={window:win,document:doc,loggedUserEmail:owner,URL,URLSearchParams,location:{search:""},sessionStorage:{getItem(){return ""},setItem(){},removeItem(){}},setTimeout(){},setInterval(){},Blob,atob};
 vm.createContext(ctx);vm.runInContext(source,ctx);
 return {api:win.AfriInternalHistory,ctx,requests,store,mutations:()=>mutations,downloads:()=>downloads};
}
test("history splits received, urgent and sent; excludes other accounts and emits opaque owned ID",async()=>{
 const x=fixture();let inbound=await x.api.list("INTERNAL_IN"),urgent=await x.api.list("INTERNAL_URGENT"),sent=await x.api.list("INTERNAL_OUT");
 assert.equal(inbound.items.length,1);assert.equal(inbound.items[0].id,"in:"+suffix);assert.equal(inbound.items[0].origin,"internal");assert.equal(urgent.items[0].id,"in:"+urgentSuffix);assert.equal(sent.items[0].id,"out:"+suffix);assert.equal(x.mutations(),0);
});
test("reads own exact row, returns plain text and attachment metadata only, no mark-read",async()=>{
 let x=fixture(),m=await x.api.read("in:"+suffix);assert.equal(m.body_text,base.body);assert.equal(m.unread,true);assert.equal(m.attachments[0].name,"doc.txt");assert.equal(m.attachments[0].id,"file:0");assert.equal(m.attachments[0].d,undefined);assert.equal(x.mutations(),0);
});
test("rejects foreign/malformed id and forged attachment ownership",async()=>{
 let x=fixture();await assert.rejects(x.api.read("msg:"+other+":"+suffix));await assert.rejects(x.api.read("in:"+other+":"+suffix));x.store.find(r=>r.key==="att:"+suffix).value.to=[other];let m=await x.api.read("in:"+suffix);assert.equal(m.attachments.length,0);assert.equal(m.attachment_unavailable,true);await assert.rejects(x.api.download("in:"+suffix,"file:0"));assert.equal(x.downloads(),0);assert.equal(x.mutations(),0);
});
test("valid attachment download uses existing downloader only after fresh exact read",async()=>{
 let x=fixture();assert.equal(await x.api.download("in:"+suffix,"file:0"),true);assert.equal(x.downloads(),1);await assert.rejects(x.api.download("in:"+suffix,"file:1"));assert.equal(x.mutations(),0);
});
test("session switch suppresses data",async()=>{
 let x=fixture({switchOnRead:true});await assert.rejects(x.api.read("in:"+suffix),/session a changé/);assert.equal(x.mutations(),0);
});
