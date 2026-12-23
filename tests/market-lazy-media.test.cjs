const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const source=fs.readFileSync(process.env.AFRIFLOW_LAZY_TEST_SOURCE||path.join(__dirname,"..","market.js"),"utf8");
const part=source.slice(source.indexOf("  function slug(s)"),source.indexOf("  /* ---------- Bandeau éditable"));
function harness({enabled=true}={}){
 const products=Array.from({length:13},(_,i)=>({id:"p"+i,name:"Product "+i,original_path:"image",listing_type:i===12?"announcement":"product",is_active:true}));
 const nodes=products.map((p,i)=>({isConnected:true,dataset:{marketImage:p.id},rect:{width:200,height:200,top:i<3?i*230:1000+i*100,left:0,right:200,bottom:i<3?i*230+200:1200+i*100},getBoundingClientRect(){return this.rect;}}));
 const requests=[],observers=[];
 const state={products,context:{kind:"public"},imgs:{},imgErr:{},rotationStep:0};
 let hero=null;
 const document={querySelectorAll:s=>s==="[data-market-image], .af-product-slide.on[data-market-hero]"?nodes:[],querySelector:s=>s===".af-product-slide.on[data-market-hero]"?hero:null};
 class IO{
  constructor(cb,opts){this.cb=cb;this.opts=opts;this.nodes=[];observers.push(this);}
  observe(node){this.nodes.push(node);}
  unobserve(node){this.nodes=this.nodes.filter(x=>x!==node);}
  disconnect(){this.nodes=[];this.disconnected=true;}
  enter(node){this.cb([{isIntersecting:true,target:node}],this);}
 }
 const window={innerWidth:390,innerHeight:800,loggedUserEmail:""};
 const ctx=vm.createContext({window,document,state,catalogRequest:1,EXT:["jpg","webp"],productById:id=>products.find(p=>p.id===id),isAdmin:()=>false,publicMode:()=>true,isAnnouncement:p=>p.listing_type==="announcement",sb:()=>({functions:{invoke:(name,opts)=>new Promise(resolve=>requests.push({id:opts.body.productId,rotation:opts.body.rotation,resolve}))}}),console:{warn(){}},...(enabled?{IntersectionObserver:IO}:{})});
 vm.runInContext(part,ctx);
 const finish=async i=>{requests[i].resolve({data:{url:"https://example.test/"+requests[i].id+".webp"}});for(let n=0;n<12;n++)await Promise.resolve();};
 return {ctx,state,nodes,requests,observers,finish,hero(node){hero=node;}};
}
test("initial viewport requests only visible products; near-screen and scroll trigger remaining cards",async()=>{
 const h=harness();h.ctx.loadInitialImages();
 assert.deepEqual(h.requests.map(r=>r.id),["p0","p1","p2"]);
 const obs=h.observers[0];assert.match(obs.opts.rootMargin,/160px/);
 obs.enter(h.nodes[3]);obs.enter(h.nodes[4]);
 assert.equal(h.requests.length,5);
 obs.enter(h.nodes[11]);assert.equal(h.requests[5].id,"p11");
 obs.enter(h.nodes[11]);assert.equal(h.requests.length,6,"duplicate in-flight image");
 for(let i=0;i<6;i++)await h.finish(i);
 assert.ok(h.state.imgs.p11);
});
test("detail outside the initial batch is immediately requested without scroll",async()=>{
 const h=harness();h.ctx.loadInitialImages();
 h.ctx.requestMarketImage(h.state.products[12],0,false);
 assert.equal(h.requests.at(-1).id,"p12");await h.finish(3);
 assert.ok(h.state.imgs.p12);
});
test("re-render disconnects stale observers, old catalogue media cannot overwrite current cards",async()=>{
 const h=harness();h.ctx.loadInitialImages();const old=h.observers[0];
 h.ctx.loadInitialImages();assert.equal(old.disconnected,true);
 old.enter(h.nodes[9]);assert.equal(h.requests.length,3);
 h.ctx.catalogRequest++;
 await h.finish(0);assert.equal(h.state.imgs.p0,undefined);
 h.ctx.loadInitialImages();assert.equal(h.requests.length,6);
});
test("carousel refresh is preserved near viewport without requesting an unseen slide",async()=>{
 const h=harness();h.ctx.loadInitialImages();await h.finish(0);
 const slide=h.nodes[0];slide.dataset.marketHero="p0";h.hero(slide);
 h.state.rotationStep=2;h.ctx.rotateVisibleHero();
 assert.equal(h.requests.at(-1).rotation,2);await h.finish(3);
 const unseen=h.nodes[10];unseen.dataset.marketHero="p10";h.hero(unseen);h.ctx.rotateVisibleHero();assert.equal(h.requests.length,4);
 h.observers.at(-1).enter(unseen);assert.equal(h.requests.at(-1).id,"p10");
});
test("without IntersectionObserver, former eager compatibility path still loads catalogue",()=>{
 const h=harness({enabled:false});h.ctx.loadInitialImages();
 assert.equal(h.requests.length,13);
});
