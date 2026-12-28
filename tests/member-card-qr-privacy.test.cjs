const test=require('node:test');const assert=require('node:assert/strict');
const origin='https://afriflow.pages.dev';
// Contract test for the existing secure protocol. All persons and tokens here are synthetic.
test('QR contains only opaque fragment, issuer consent/holder approval are mandatory, scanner must be approved and authenticated',async()=>{
 const {makeMemberCardHandler}=await import('../supabase/functions/afriflow-member-card/protocol.mjs');
 let saved=null,qrInput=null,issues=0;
 const handler=makeMemberCardHandler({origin,
  identity:async header=>({'Bearer member-a':'member-a','Bearer member-b':'member-b','Bearer pending':'pending'})[header]||null,
  allow:async()=>true,
  issue:async(owner,digest,token)=>{issues++;if(owner!=='member-a')return null;const expiresAt=new Date(Date.now()+86400000).toISOString();saved={owner,digest,token,expiresAt};return expiresAt},
  status:async owner=>saved?.owner===owner?{token:saved.token,expiresAt:saved.expiresAt}:null,
  revoke:async owner=>{if(saved?.owner===owner)saved=null},
  lookup:async(viewer,digest)=>['member-a','member-b'].includes(viewer)?saved?.digest===digest?{name:'Titulaire fictif',status:'shareholder_approved',email:'private@example.invalid',memberId:'AFW-PRIVATE',birthDate:'2000-01-01'}:null:{denied:true},
  qr:url=>{qrInput=url;return '<svg xmlns="http://www.w3.org/2000/svg"/>'}
 });
 const call=(body,who)=>handler(new Request(origin+'/api/member-card-verify',{method:'POST',headers:{'content-type':'application/json',...(who?{authorization:'Bearer '+who}:{})},body:JSON.stringify(body)}));
 assert.equal((await call({action:'issue'},'member-a')).status,400);assert.equal(issues,0);
 assert.equal((await call({action:'issue',consent:true})).status,401);assert.equal(issues,0);
 assert.equal((await call({action:'issue',consent:true},'pending')).status,409);
 assert.deepEqual(await(await call({action:'status'},'member-b')).json(),{active:false});
 const issued=await(await call({action:'issue',consent:true},'member-a')).json(),url=new URL(issued.url);
 assert.equal(qrInput,issued.url);assert.equal(url.origin,origin);assert.equal(url.pathname,'/verifier-carte-membre');assert.equal(url.search,'');assert.match(url.hash,/^#[a-f0-9]{48}$/);assert.doesNotMatch(issued.url,/AFW|Titulaire|@|2000/);
 assert.deepEqual(await(await call({action:'status'},'member-b')).json(),{active:false});
 const token=url.hash.slice(1);
 assert.equal((await call({action:'verify',token})).status,401);
 assert.equal((await call({action:'verify',token},'pending')).status,403);
 assert.deepEqual(await(await call({action:'verify',token},'member-b')).json(),{name:'Titulaire fictif',status:'shareholder_approved'});
 assert.deepEqual(await(await call({action:'status'},'member-a')).json(),{active:true,...issued});
 await call({action:'revoke'},'member-a');assert.equal((await call({action:'verify',token},'member-b')).status,404);
 assert.deepEqual(await(await call({action:'status'},'member-a')).json(),{active:false});
});
