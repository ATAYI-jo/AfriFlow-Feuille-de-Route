const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),{stripTypeScriptTypes}=require("node:module"),crypto=require("node:crypto");
const source=fs.readFileSync(require("node:path").join(__dirname,"../supabase/functions/afrimail-dropbox/index.ts"),"utf8");
const clientSource=fs.readFileSync(require("node:path").join(__dirname,"../modules/messaging/internal-messaging.js"),"utf8");
const sender="sender@example.com",recipient="recipient@example.com",stranger="stranger@example.com",message="1700000000000:abcd",hash="a".repeat(64),chunk=2*1024*1024;
function setup(){
 let handler,files=new Map(),session=Buffer.alloc(0),calls=[],rows={},quota=100e9,share=false,changeHash=false;
 const env={SUPABASE_URL:"https://fake.supabase.co",SUPABASE_ANON_KEY:"anon",SUPABASE_SERVICE_ROLE_KEY:"test-only-signing-key",DROPBOX_REFRESH_TOKEN:"mock-refresh"};
 const uid={sender:"sender-id",recipient:"recipient-id",stranger:"stranger-id"},emails={sender,recipient,stranger};
 const auth={getUser:async(jwt)=>({data:{user:emails[jwt]?{id:uid[jwt],email:emails[jwt],email_confirmed_at:"2026-01-01",factors:[]}:null}})};
 function createClient(url,key,opts){const caller=opts.global?.headers.Authorization.replace("Bearer ",""); return {auth,rpc:async()=>({data:false}),from(table){
   let id,ids;
   const q={select(){return q},eq(k,v){id=v;return q},in(k,v){ids=v;return q},then(resolve){return resolve({data:ids.map(email=>({email}))})},async maybeSingle(){if(table==="afriflow_market_profiles")return {data:{access_mode:"shareholder_approved"}};if(table==="afriflow_state")return {data:rows[id]?{value:rows[id]}:null};return {data:null}}};return q;
 }}}
 function j(d,status=200){return new Response(JSON.stringify(d),{status,headers:{"Content-Type":"application/json"}})}
 const fakeFetch=async(url,opt)=>{calls.push(url);
 if(url.includes("oauth2/token"))return j({access_token:"mock"});
 if(url.includes("get_space_usage"))return j({used:0,allocation:{allocated:quota}});
 if(url.includes("get_metadata")){
   const p=JSON.parse(opt.body).path;if(p==="/AfriFlow-Mail-Private")return j({".tag":"folder",...(share?{sharing_info:{}}:{})});
   return j({".tag":"file",size:files.get(p),content_hash:changeHash?"b".repeat(64):hash});
 }
 if(url.includes("get_temporary_link"))return j({link:"https://mock.dropbox.test/download"});
 const args=JSON.parse(opt.headers["Dropbox-API-Arg"]);
 if(url.endsWith("/files/upload")){files.set(args.path,opt.body.length);return j({size:opt.body.length,content_hash:hash});}
 if(url.endsWith("/upload_session/start")){session=Buffer.from(opt.body);return j({session_id:"session"});}
 if(url.endsWith("/upload_session/append_v2")){assert.equal(args.cursor.offset,session.length);session=Buffer.concat([session,Buffer.from(opt.body)]);return new Response("");}
 if(url.endsWith("/upload_session/finish")){assert.equal(args.cursor.offset,session.length);session=Buffer.concat([session,Buffer.from(opt.body)]);files.set(args.commit.path,session.length);return j({size:session.length,content_hash:hash});}
 throw Error(url);
 };
 vm.runInNewContext(stripTypeScriptTypes(source.replace(/^import .*$/gm,""),{mode:"strip"}),{Deno:{env:{get:k=>env[k]},serve:f=>handler=f},createClient,needsSecondFactor:()=>false,fetch:fakeFetch,Response,Request,TextEncoder,TextDecoder,crypto:crypto.webcrypto,URLSearchParams,AbortSignal,Uint8Array,atob,btoa,console:{error(){}}});
 const request=async(who,p)=>{const r=await handler(new Request("https://fake.supabase.co/functions/v1/afrimail-dropbox",{method:"POST",headers:{authorization:"Bearer "+who,origin:"https://afriflow.pages.dev","content-type":"application/json"},body:JSON.stringify(p)}));return {status:r.status,...await r.json()}};
 const start=(size,data)=>request("sender",{action:"start",size,name:"test.jpg",mime:"image/jpeg",message,recipients:[recipient],data:Buffer.alloc(data,42).toString("base64")});
 const bind=receipt=>{rows["sent:"+sender+":"+message]={from:sender,to:recipient,att:message};rows["msg:"+recipient+":"+message]={from:sender,to:recipient,att:message};rows["att:"+message]={from:sender,to:[recipient],files:[{r:receipt}]};};
 return {request,start,bind,files,calls,setQuota:x=>quota=x,setShare:x=>share=x,setHash:x=>changeHash=x};
}
test("small attachment stored in Dropbox, only exact sent/received participants can obtain download",async()=>{
 const x=setup(),r=await x.start(10,10);assert.equal(r.status,200);assert.equal(r.offset,10);assert.ok(r.receipt);assert.equal(x.files.size,1);
 assert.equal((await x.request("recipient",{action:"download",receipt:r.receipt})).status,404);
 x.bind(r.receipt);assert.ok((await x.request("recipient",{action:"download",receipt:r.receipt})).url);assert.ok((await x.request("sender",{action:"download",receipt:r.receipt})).url);
 assert.equal((await x.request("stranger",{action:"download",receipt:r.receipt})).status,403);
 assert.notEqual((await x.request("recipient",{action:"download",receipt:r.receipt+"x"})).status,200);
 x.setHash(true);assert.equal((await x.request("recipient",{action:"download",receipt:r.receipt})).status,404);
});
test("file above previous 2.5 MB limit sent in bounded chunks",async()=>{
 const x=setup(),size=chunk*2+9,r=await x.start(size,chunk);assert.equal(r.status,200);assert.equal(r.offset,chunk);assert.ok(r.ticket);
 const data=Buffer.alloc(chunk).toString("base64");
 assert.notEqual((await x.request("stranger",{action:"append",ticket:r.ticket,offset:chunk,data})).status,200);
 const a=await x.request("sender",{action:"append",ticket:r.ticket,offset:chunk,data});assert.equal(a.offset,chunk*2);
 const f=await x.request("sender",{action:"finish",ticket:r.ticket,offset:chunk*2,data:Buffer.alloc(9).toString("base64")});assert.equal(f.offset,size);assert.ok(f.receipt);assert.equal([...x.files.values()][0],size);
});
test("quota and private folder checked before Dropbox writes",async()=>{
 const x=setup();x.setQuota(2);assert.equal((await x.start(10,10)).status,507);assert.equal(x.files.size,0);
 x.setQuota(100);x.setShare(true);assert.notEqual((await x.start(10,10)).status,200);assert.equal(x.files.size,0);
});
test("client no longer embeds data URLs on send and legacy attachments still supported",()=>{
 assert.match(clientSource,/uploadAttachment\(F\[i\]/);assert.match(clientSource,/storage:"dropbox",r:result.receipt/);
 assert.doesNotMatch(clientSource,/2,5 Mo|Promise\.all\(F\.map\(readFile\)/);
 assert.match(clientSource,/if\(fs.some\(safeDropbox\)\)/);assert.match(clientSource,/dataBlob\(f\.d\)/);
});
