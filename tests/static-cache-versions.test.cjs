const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const root=path.join(__dirname,"..");
const read=f=>fs.readFileSync(path.join(root,f));
const {files,version,expectedHtml,verify}=require("../tools/version-cached-assets.cjs");
const headers=read("_headers").toString();
const index=read("index.html").toString();
test("only exact approved static paths receive five-minute cache; live and private paths unchanged",()=>{
 const cached=[];
 let location="";
 for(const line of headers.split(/\r?\n/)){
  if(line.startsWith("/"))location=line.trim();
  if(/Cache-Control: public, max-age=300, must-revalidate/.test(line))cached.push(location);
 }
 assert.deepEqual(cached.sort(),files.map(f=>"/"+f).sort());
 for(const f of files)assert.ok(f.endsWith(".js")||f.endsWith(".css"));
 assert.ok(!cached.some(x=>x.includes("*")||x.includes("html")||x.includes("session")||x.includes("sw.js")));
 assert.match(headers,/\/verifier-carte-membre\*[\s\S]*?Cache-Control: no-store/);
 assert.doesNotMatch(headers,/^\/api\/.*\n\s+Cache-Control: public/m);
});
test("all cached URLs match content and a build refuses stale references",()=>{
 assert.doesNotThrow(verify);
 assert.equal(expectedHtml(index,read),index);
 assert.match(read("tools/build-public.cjs").toString(),/require\('\.\/version-cached-assets\.cjs'\)\.verify\(\)/);
 const target="market.js",old=version(read(target)),changed=Buffer.concat([read(target),Buffer.from("\n// synthetic change\n")]);
 const next=expectedHtml(index,f=>f===target?changed:read(f));
 assert.notEqual(next,index);
 assert.ok(next.includes("market.js?v="+version(changed)));
 assert.ok(!next.includes('src="./market.js?v='+old+'"'));
 for(const f of files.filter(x=>x!==target))assert.ok(next.includes(f+"?v="+version(read(f))));
});
test("a repeat visit within short freshness skips revalidation; changing URL misses cache",()=>{
 // Deterministic HTTP freshness model, not a browser latency measurement.
 const publicAssets=files.filter(f=>!f.startsWith("afriflow-admin-profile")&&f!=="afriflow-admin-market.js");
 function calls(maxAge,age,changed){
  return publicAssets.filter(f=>changed===f||age>=maxAge).length;
 }
 assert.equal(calls(0,120),3);
 assert.equal(calls(300,120),0);
 assert.equal(calls(300,120,"market.js"),1);
 assert.equal(calls(300,300),3);
});
