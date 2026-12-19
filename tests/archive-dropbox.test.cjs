const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const {stripTypeScriptTypes}=require('node:module');
const code=stripTypeScriptTypes(fs.readFileSync(require('node:path').resolve(__dirname,'../supabase/functions/afriflow-archive-dropbox/index.ts'),'utf8').replace(/^import .*$/m,''));

async function simulate({previous=null,conflict=false,same=true,allowed=true}={}) {
  const calls=[];
  let handle,mode,receipt;
  const job={day:'2026-12-19',slot:6,bytes:3,previous,content:btoa('abc')};
  const client={rpc:async (name,args)=>{
    calls.push(name);
    if(name==='af_claim_dropbox_copy') return {data:allowed?job:null};
    receipt=args;return {data:true};
  }};
  const fetch=async (url,options)=>{
    const op=url.split('/').pop(); calls.push(op);
    if(op==='token')return Response.json({access_token:'fixture'});
    const arg=JSON.parse(options.headers['Dropbox-API-Arg']);
    assert.equal(arg.path,'/AfriFlow-Recovery-v1/day-6.pgp');
    if(op==='upload'){
      mode=arg.mode;
      assert.equal(arg.autorename,false);
      assert.equal(arg.strict_conflict,true);
      assert.equal(Buffer.from(options.body).toString(),'abc');
      return conflict?new Response(null,{status:409}):Response.json({rev:'fresh'});
    }
    assert.equal(op,'download');
    return new Response(same?'abc':'abd',{headers:{'Dropbox-API-Result':JSON.stringify({rev:'fresh',size:3})}});
  };
  vm.runInNewContext(code,{Deno:{serve:fn=>{handle=fn},env:{get:key=>key==='DROPBOX_ROOT'?'':'fixture'}},
    createClient:()=>client,fetch,URLSearchParams,Response,AbortSignal,atob});
  const result=await handle(new Request('https://example.test',{method:'POST',headers:{'x-af-copy':'a'.repeat(64)}}));
  return {status:result.status,receipt,mode,calls};
}
test('A rejected copy ticket cannot initiate a transfer',async()=>{
  const r=await simulate({allowed:false});
  assert.equal(r.status,403);
  assert.deepEqual(r.calls,['af_claim_dropbox_copy']);
});
test('Initial upload uses add mode and confirms a byte-for-byte readback',async()=>{
  const r=await simulate();
  assert.equal(r.mode,'add');assert.equal(r.status,200);assert.equal(r.receipt.copy_bytes,3);
  assert.equal(r.receipt.copy_rev,'fresh');
});
test('Rotation uses only the last confirmed revision',async()=>{
  const r=await simulate({previous:'old'});
  assert.equal(r.mode['.tag'],'update');assert.equal(r.mode.update,'old');assert.equal(r.status,200);
});
test('Conflict never overwrites an unrelated file even at the same size',async()=>{
  const r=await simulate({conflict:true,same:false});
  assert.equal(r.status,409);assert.equal(r.receipt,undefined);
  assert.equal(r.calls.filter(x=>x==='upload').length,1);
});
test('Retry recovers a missing receipt for identical content',async()=>{
  assert.equal((await simulate({conflict:true})).status,200);
});
