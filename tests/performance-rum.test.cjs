const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const read=f=>fs.readFileSync(path.join(__dirname,"..",f),"utf8");
const index=read("index.html"), script=read("afriflow-perf-rum.js");
const worker=vm.runInNewContext(read("_worker.js").replace("export default {","const worker = {")+"\nworker",{Request,Response,URL,TextDecoder,Set});
const origin="https://example.test";
const request=(body,headers={},method="POST",url="/api/performance",country="BF")=>{
 const req=new Request(origin+url,{method,headers:{origin,"content-type":"application/json","sec-fetch-site":"same-origin",...headers},...(method==="POST"?{body:typeof body==="string"?body:JSON.stringify(body)}:{})});
 Object.defineProperty(req,"cf",{value:{country}});
 return req;
};
const metric={v:1,release:"test-build",metric:"LCP",bucket:26};
const env=out=>({AF_PERF_ENABLED:"1",AF_PERF_RELEASE:"test-build",AF_PERF:{writeDataPoint(x){out.push(JSON.parse(JSON.stringify(x)))}}});
const client=({enabled="true",random=0.1,gpc=false,dnt="0"}={})=>{
 const callbacks={},requests=[];
 const window={navigator:{globalPrivacyControl:gpc,doNotTrack:dnt},doNotTrack:dnt,fetch:(url,opts)=>{requests.push({url,...opts,body:JSON.parse(opts.body)});return Promise.resolve();},
  webVitals:Object.fromEntries(["onLCP","onCLS","onINP"].map(k=>[k,(callback)=>{callbacks[k]=callback}]))};
 const document={currentScript:{getAttribute:k=>({"data-enabled":enabled,"data-release":"test-build"})[k]}};
 const math=Object.create(Math);math.random=()=>random;
 // Only glue here: upstream implementation is pinned and independently parsed.
 vm.runInNewContext(script.slice(script.indexOf("// AF_PERF_CLIENT")), {document,window,navigator:window.navigator,Math:math,Set,Number});
 return {callbacks,requests};
};

test("RUM is not linked in current HTML, uses exact public build asset",()=>{
 assert.doesNotMatch(index,/afriflow-perf-rum\.js|\/api\/performance/);
 assert.doesNotThrow(()=>new vm.Script(script));
 assert.match(script,/web-vitals 6\.2\.3/);
 assert.doesNotMatch(script,/sourceMappingURL=/);
 assert.match(read("tools/build-public.cjs"),/["']\/afriflow-perf-rum\.js["']/);
});
test("RUM disabled, opt-out and non-sampled visitors create no listeners or requests",()=>{
 for(const args of [{enabled:"false"},{gpc:true},{dnt:"1"},{random:0.9}]){
  const c=client(args);assert.equal(Object.keys(c.callbacks).length,0);assert.equal(c.requests.length,0);
 }
});
test("RUM client strips IDs, routes, elements and rounds values; one report per metric",()=>{
 const c=client();
 c.callbacks.onLCP({name:"LCP",value:2501,id:"fake-private-id",entries:[{url:"private",element:"name"}],navigationType:"navigate"});
 c.callbacks.onLCP({name:"LCP",value:9999});
 c.callbacks.onINP({name:"INP",value:175});
 c.callbacks.onCLS({name:"CLS",value:0.12});
 assert.equal(c.requests.length,3);
 assert.deepEqual(c.requests.map(x=>JSON.parse(JSON.stringify(x.body))),[
  {v:1,release:"test-build",metric:"LCP",bucket:26},
  {v:1,release:"test-build",metric:"INP",bucket:7},
  {v:1,release:"test-build",metric:"CLS",bucket:12}
 ]);
 for(const r of c.requests){
  assert.equal(r.url,"/api/performance");assert.equal(r.credentials,"omit");
  assert.equal(r.referrerPolicy,"no-referrer");assert.equal(r.mode,"same-origin");
  assert.equal(r.keepalive,true);assert.ok(JSON.stringify(r.body).length<128);
  assert.doesNotMatch(JSON.stringify(r),/fake-private-id|private|element/);
 }
});
test("RUM skips unsupported, non-finite, soft-navigation and restored document measurements",()=>{
 const c=client();
 c.callbacks.onLCP({name:"LCP",value:1,navigationType:"soft-navigation"});
 c.callbacks.onINP({name:"INP",value:NaN});
 c.callbacks.onCLS({name:"CLS",value:0.2,navigationType:"back-forward-cache"});
 assert.equal(c.requests.length,0);
});
test("RUM receiver fails closed without binding or feature flag",async()=>{
 const out=[];
 for(const e of [{},{...env(out),AF_PERF_ENABLED:"0"},{...env(out),AF_PERF_RELEASE:undefined}]){
  assert.equal((await worker.fetch(request(metric),e)).status,404);
 }
 assert.equal(out.length,0);
});
test("RUM receiver accepts only bounded anonymous data and coarse country groups",async()=>{
 const out=[];
 for(const country of ["BF","TG","FR","US"]){
  const r=await worker.fetch(request(metric,{},"POST","/api/performance",country),env(out));
  assert.equal(r.status,204);assert.equal(r.headers.get("cache-control"),"no-store");
 }
 assert.deepEqual(out,["BF","TG","FR","OTHER"].map(c=>({
  indexes:["LCP"],blobs:["LCP",c,"test-build"],doubles:[2600]
 })));
});
test("RUM drops privacy opt-outs, credentialed requests and invalid payloads",async()=>{
 const out=[], e=env(out);
 const cases=[
  [request(metric,{"sec-gpc":"1"}),204], [request(metric,{dnt:"1"}),204],
  [request(metric,{origin:"https://another.test"}),403],
  [request(metric,{"sec-fetch-site":"cross-site"}),403],
  [request(metric,{cookie:"session=fake"}),400],
  [request(metric,{authorization:"Bearer fake"}),400],
  [request(metric,{referer:origin+"/private"}),400],
  [request({...metric,email:"a@b.test"}),400],
  [request({...metric,release:"old-build"}),400],
  [request({...metric,metric:["LCP"]}),400],
  [request({...metric,bucket:601}),400],
  [request({...metric,metric:"__proto__"}),400],
  [request("x".repeat(129)),413],
  [request(metric,{"content-type":"text/plain"}),415],
  [request(metric,{},"GET"),405],
  [request(metric,{},"POST","/api/performance?private=yes"),403],
  [request(metric,{},"POST","/api/performance/extra"),404],
 ];
 for(const [req,status] of cases)assert.equal((await worker.fetch(req,e)).status,status);
 assert.equal(out.length,0);
});
