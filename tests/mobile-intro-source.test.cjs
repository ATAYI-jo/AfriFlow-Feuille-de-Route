const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm"),crypto=require("node:crypto");
const root=path.join(__dirname,".."),html=fs.readFileSync(path.join(root,"index.html"),"utf8"),core=fs.readFileSync(path.join(root,"afriflow-core.js"),"utf8");
const videoTag=html.match(/<video id="introVideo"[^>]*>/)[0];
const mobile=videoTag.match(/data-intro-mobile="([^"]+)"/)[1],desktop=videoTag.match(/data-intro-desktop="([^"]+)"/)[1];
const part=core.slice(core.indexOf("function initIntro(){"),core.indexOf("/* ---------- Démarrage",core.indexOf("function initIntro(){")));
function fixture({isMobile=false,saveData=false,reduced=false,returning=false,showBackground=false}={}){
 let srcs=[],plays=[],events={},classes=[],stored=false,now=0,id=0;
 const jobs=new Map(),nodes={};
 function node(name){const n={dataset:{},style:{},classList:{add(x){classes.push(x)}},setAttribute(){},addEventListener(k,f){events[name+":"+k]=f},play(){plays.push(name);return Promise.resolve()},pause(){}};
 Object.defineProperty(n,"src",{set(v){srcs.push({name,v})}});return n}
 for(const name of ["intro","introVideo","introBackdropVideo","introSnd","introSkip"])nodes[name]=node(name);
 nodes.introVideo.dataset={introMobile:mobile,introDesktop:desktop};
 const ctx={window:{matchMedia:q=>({matches:q.includes("prefers-reduced-motion")?reduced:isMobile}),dispatchEvent(){},removeEventListener(){}},
  document:{documentElement:{classList:{contains:x=>returning&&x==="no-intro",add(x){classes.push(x)}}}},
  navigator:{connection:{saveData}},$:n=>nodes[n],ic:()=>"",getComputedStyle:()=>({display:showBackground?"block":"none"}),sessionStorage:{setItem(){stored=true}},INTRO_KEY:"intro-seen",Event:class{constructor(type){this.type=type}},
  setTimeout(f,delay){const i=++id;jobs.set(i,{f,at:now+delay});return i},clearTimeout:i=>jobs.delete(i)};
 vm.createContext(ctx);vm.runInContext(part+"\ninitIntro()",ctx);
 function advance(ms){const end=now+ms;while(true){const next=[...jobs.entries()].filter(x=>x[1].at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;now=next[1].at;jobs.delete(next[0]);next[1].f()}now=end}
 return {srcs,plays,nodes,events,classes,advance,get stored(){return stored}};
}
test("mobile uses only the reduced source, desktop keeps only HD",()=>{
 const a=fixture({isMobile:true}),b=fixture();
 assert.deepEqual(a.srcs,[{name:"introVideo",v:mobile}]);assert.deepEqual(b.srcs,[{name:"introVideo",v:desktop}]);
 assert.deepEqual(a.plays,["introVideo"]);assert.deepEqual(b.plays,["introVideo"]);
 const data=fs.readFileSync(path.join(root,mobile.split("?")[0]));
 assert.equal(crypto.createHash("sha256").update(data).digest("hex").slice(0,10),mobile.split("v=")[1]);
 assert.ok(data.length<0.5*fs.statSync(path.join(root,desktop.split("?")[0])).size);
});
test("hidden backdrop never requests another source, visible backdrop uses the same rendition",()=>{
 const x=fixture({isMobile:true,showBackground:true});
 assert.deepEqual(x.srcs,[{name:"introVideo",v:mobile},{name:"introBackdropVideo",v:mobile}]);
});
test("return visits, reduced motion and data saver do not fetch either file",()=>{
 for(const args of [{returning:true},{reduced:true},{saveData:true}]){const x=fixture(args);assert.equal(x.srcs.length,0);assert.equal(x.plays.length,0)}
 const v=html.slice(html.indexOf('<video id="introBackdropVideo"'),html.indexOf('<button type="button" id="introSnd"'));
 assert.doesNotMatch(v,/<source\b|\s+src=/);
});
test("ending, skipping or media error still finishes the introduction",()=>{
 const x=fixture({isMobile:true});x.events["introVideo:ended"]();x.advance(850);assert.ok(x.classes.includes("af-intro-finished"));x.advance(700);assert.equal(x.nodes.intro.style.display,"none");
 for(const action of ["skip","error"]){const y=fixture({isMobile:true});if(action==="skip")y.nodes.introSkip.onclick({preventDefault(){},stopPropagation(){}});else y.events["introVideo:error"]();assert.ok(y.classes.includes("af-intro-finished"));assert.ok(y.stored)}
});
