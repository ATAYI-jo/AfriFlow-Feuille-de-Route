const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const path=require("node:path");
const source=fs.readFileSync(path.join(__dirname,"../modules/messaging/internal-messaging.js"),"utf8");
async function harness(code=source,inert=true){
 const start=code.indexOf("async function compose(to,subj){"),end=code.indexOf("\nvar prev=window.onRole;",start);
 assert.ok(start>=0&&end>start);
 let ticks=0,now=0,serial=0,writes=0,owner="sender@example.invalid",epoch=0;
 const jobs=new Map(),e={};
 const el=id=>e[id]||(e[id]={value:"",textContent:"",attrs:{},setAttribute(k,v){this.attrs[k]=v},removeAttribute(k){delete this.attrs[k]},addEventListener(k,f){this[k]=f}});
 const list=el("mList");if(inert)list.inert=false;
 Object.defineProperty(list,"innerHTML",{get(){return this.html||""},set(value){this.html=value;writes++}});
 const h={isConnected:true,innerHTML:""};
 const members=Array.from({length:22},(_,i)=>({name:i===0?"Alicia Test":i===1?"Bob Test":"Compte "+i,email:"member"+i+"@example.invalid"}));
 const ctx={window:{},AFRI:{listMembers:async()=>members},msgHost:()=>h,$:el,me:()=>owner,esc:x=>String(x),mailEpoch:epoch,setTimeout(f,d){let id=++serial;jobs.set(id,{f,at:now+d});return id},clearTimeout:id=>jobs.delete(id),console};
 vm.createContext(ctx);
 await vm.runInContext(code.slice(start,end)+'\ncompose(null,null)',ctx);
 function advance(ms){const until=now+ms;while(true){const next=[...jobs.entries()].filter(x=>x[1].at<=until).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;now=next[1].at;jobs.delete(next[0]);next[1].f();ticks++}now=until}
 return {e,el,list,h,ctx,advance,get writes(){return writes},get ticks(){return ticks},get jobs(){return jobs.size},changeOwner(){owner="other@example.invalid"},input(q){el("mQ").value=q;el("mQ").oninput()}};
}
test("six frappes rapides : un seul rendu, même résultat",async()=>{
 const x=await harness(),before=x.writes;
 for(const q of ["a","al","ali","alic","alici","alicia"]){x.input(q);x.advance(45)}
 assert.equal(x.writes,before);assert.equal(x.list.inert,true);
 x.advance(150);assert.equal(x.writes-before,1);assert.equal(x.list.inert,false);
 assert.match(x.list.innerHTML,/Alicia Test/);assert.doesNotMatch(x.list.innerHTML,/Bob Test/);
});
test("la sélection préexistante et la sélection immédiate restent exactes",async()=>{
 const x=await harness();
 x.list.onchange({target:{type:"checkbox",checked:true,value:"member1@example.invalid"}});
 x.input("alicia");
 x.list.onchange({target:{type:"checkbox",checked:true,value:"member3@example.invalid"}});
 x.el("mAll").onclick();assert.equal(x.jobs,0);
 assert.equal(x.el("mCnt").textContent,"· 2 sélectionnés");assert.match(x.list.innerHTML,/member0@example.invalid" checked/);
 x.input("bob");x.el("mQ").onblur();assert.match(x.list.innerHTML,/member1@example.invalid" checked/);
 x.input("alic");x.el("mNone").onclick();assert.equal(x.el("mCnt").textContent,"");assert.equal(x.jobs,0);
});
test("vider la recherche ou appuyer sur Entrée affiche immédiatement",async()=>{
 const x=await harness();x.input("alicia");x.input("");assert.equal(x.jobs,0);assert.match(x.list.innerHTML,/Bob Test/);
 x.input("bob");x.el("mQ").keydown({key:"Enter",preventDefault(){}});assert.equal(x.jobs,0);assert.doesNotMatch(x.list.innerHTML,/Alicia Test/);
});
test("changement de compte, écran fermé ou autre version du formulaire annule le rendu différé",async()=>{
 for(const mode of ["owner","closed","epoch"]){const x=await harness();const n=x.writes;x.input("bob");if(mode==="owner")x.changeOwner();if(mode==="closed")x.h.isConnected=false;if(mode==="epoch")x.ctx.mailEpoch++;x.advance(200);assert.equal(x.writes,n)}
});
test("navigateur sans inert : fonctionnement immédiat conservé",async()=>{
 const x=await harness(source,false);const n=x.writes;x.input("bob");assert.equal(x.writes,n+1);assert.equal(x.jobs,0);
});
// Benchmark only when old source is explicitly provided; no dependency on external project copy.
if(process.env.AFRI_MESSAGE_BASELINE)test("comparaison avant/après des rendus sur le même scénario",async()=>{
 const old=await harness(fs.readFileSync(process.env.AFRI_MESSAGE_BASELINE,"utf8")),next=await harness();const n=old.writes,m=next.writes;
 for(const q of ["a","al","ali","alic","alici","alicia"]){old.input(q);old.advance(45);next.input(q);next.advance(45)}
 old.advance(150);next.advance(150);assert.equal(old.list.innerHTML,next.list.innerHTML);
 assert.equal(old.writes-n,6);assert.equal(next.writes-m,1);
 console.log(JSON.stringify({before:old.writes-n,after:next.writes-m}));
});
