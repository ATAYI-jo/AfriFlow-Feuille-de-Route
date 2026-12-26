const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const {stripTypeScriptTypes}=require('node:module');
const raw=fs.readFileSync('supabase/functions/afriflow-news-media/index.ts','utf8').replace(/^import .*;$/gm,'');
const source=stripTypeScriptTypes(raw);
const id='22c09340-f73c-4c2b-9a9c-9f4b7f994001';
const hash='f'.repeat(64);
const media={id,mime:'audio/mpeg',size:24,hash};
const file=new Uint8Array(24);file.set([73,68,51]);
function harness({role='admin',valid=true,secondFactor=false,readPublished=true,dropboxSize=24,dropboxHash=hash,shared=false,folderExists=true,quotaUsed=100,quotaAllocated=1000,quotaOk=true,providerMode="ok"}={}){
 let handler;const calls=[];let registered;
 const service={
  auth:{getUser:async()=>({data:{user:valid?{id:'one',email_confirmed_at:'confirmed',factors:[]}:null},error:valid?null:Error()})},
  from:()=>({select:()=>({eq:()=>({maybeSingle:async()=>({data:null})})})}),
  rpc:async(name,args)=>{calls.push(name);registered={id:args.p_id,mime:args.p_mime,size:args.p_size};return {data:registered};}
 };
 const caller={rpc:async(name)=>{calls.push(name);
  if(name==='af_is_admin')return {data:role==='admin'};
  return role==='customer'?{error:Error('denied')}:{data:readPublished?media:null};
 }};
 const ctx={Deno:{serve:fn=>handler=fn,env:{get:k=>({SUPABASE_URL:'https://test.invalid',SUPABASE_SERVICE_ROLE_KEY:'fake-server',SUPABASE_ANON_KEY:'fake-anon',DROPBOX_REFRESH_TOKEN:'fake-refresh',DROPBOX_NEWS_PRIVATE_ROOT:'/AfriFlow-Media-Private'}[k])}},
  createClient:(_url,key)=>key==='fake-server'?service:caller,needsSecondFactor:()=>secondFactor,
  Request,Response,Headers,TextEncoder,TextDecoder,Uint8Array,URL,URLSearchParams,AbortSignal,Math,crypto,atob,btoa,
  fetch:async(url,options)=>{
   if(url.startsWith('https://www.youtube.com/oembed?')){
    calls.push('oembed');assert.equal(options.redirect,'error');assert.equal(new URL(url).searchParams.get('url'),'https://www.youtube.com/watch?v=9TPfYKji-BM');
    if(providerMode==='redirect')throw Error('redirect refused');
    return Response.json({title:'Vidéo de Noël',author_name:'Chaîne test',provider_name:'YouTube',type:'video',html:'<script>bad</script>',thumbnail_url:'http://127.0.0.1/'});
   }
   if(url==='https://i.ytimg.com/vi/9TPfYKji-BM/hqdefault.jpg'){
    calls.push('thumbnail');assert.equal(options.redirect,'error');
    const jpeg=new Uint8Array(24);jpeg.set([255,216,255]);jpeg.set([255,217],22);
    return new Response(jpeg,{headers:{'Content-Type':providerMode==='bad-mime'?'text/html':'image/jpeg'}});
   }
   if(url.endsWith('/oauth2/token')){calls.push('token');return Response.json({access_token:'fake-dropbox-token'})}
   if(url.endsWith('/get_metadata')){calls.push('inspect');assert.equal(JSON.parse(options.body).path,'/AfriFlow-Media-Private');return folderExists?Response.json({'.tag':'folder',...(shared?{sharing_info:{shared_folder_id:'test'}}:{})}):Response.json({error:{'.tag':'path',path:{'.tag':'not_found'}}},{status:409})}
   if(url.endsWith('/create_folder_v2')){calls.push('folder');assert.deepEqual(JSON.parse(options.body),{path:'/AfriFlow-Media-Private',autorename:false});folderExists=true;return Response.json({metadata:{}})}
   if(url.endsWith('/get_space_usage')){calls.push('space');return quotaOk?Response.json({used:quotaUsed,allocation:{allocated:quotaAllocated}}):Response.json({}, {status:403})}
   if(url.endsWith('/upload')){calls.push('upload');const arg=JSON.parse(options.headers['Dropbox-API-Arg']);assert.match(arg.path,/^\/AfriFlow-Media-Private\/[a-f0-9-]+\.(mp3|jpg|gif)$/);assert.equal(arg.mode,'add');assert.equal(arg.autorename,false);return Response.json({id:'ignored',size:24,content_hash:hash})}
   if(url.endsWith('/download')){calls.push('download');const arg=JSON.parse(options.headers['Dropbox-API-Arg']);assert.equal(arg.path,'/AfriFlow-Media-Private/'+id+'.mp3');return new Response(file,{headers:{'Dropbox-API-Result':JSON.stringify({size:dropboxSize,content_hash:dropboxHash})}})}
   throw Error('unexpected network call');
  }
 };
 vm.runInNewContext(source,ctx);
 const req=(body,headers={})=>handler(new Request('https://test.invalid',{method:'POST',headers:{Authorization:'Bearer fake-jwt',Origin:'https://afriflow.pages.dev',...headers},body}));
 return {calls,req,upload:(body=file,type='audio/mpeg',headers={})=>req(body,{'x-af-media-action':'upload','Content-Type':type,...headers}),read:(value={action:'read',id})=>req(JSON.stringify(value),{'Content-Type':'application/json'})};
}
test('unauthenticated, MFA pending, disallowed origin do not reach Dropbox',async()=>{
 for(const [opts,headers,expected] of [[{valid:false},{},401],[{secondFactor:true},{},403],[{}, {Origin:'https://bad.invalid'},403],[{}, {Authorization:''},401]]){
  const h=harness(opts);const r=await h.upload(file,'audio/mpeg',headers);assert.equal(r.status,expected);assert.deepEqual(h.calls,[]);
 }
});
test('non-admin and invalid media are blocked before upload',async()=>{
 const member=harness({role:'member'});assert.equal((await member.upload()).status,403);assert.deepEqual(member.calls,['af_is_admin']);
 const bad=harness();assert.equal((await bad.upload(file,'text/html')).status,415);assert.equal((await bad.upload(new Uint8Array(24))).status,415);assert.equal((await bad.upload(new Uint8Array(8*1024*1024+1))).status,413);assert.ok(!bad.calls.includes('token'));
});
test('admin upload returns only descriptor, and registers after private Dropbox upload',async()=>{
 const h=harness();const r=await h.upload();assert.equal(r.status,201);const data=await r.json();assert.deepEqual(Object.keys(data.media).sort(),['id','mime','size']);assert.equal(data.media.size,24);assert.equal(data.media.mime,'audio/mpeg');assert.deepEqual(h.calls,['af_is_admin','token','space','inspect','upload','af_register_news_media']);
});
test('members read only published UUIDs, deny arbitrary paths and unpublished media',async()=>{
 const h=harness({role:'member'});const r=await h.read();assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'application/octet-stream');assert.equal(r.headers.get('cache-control'),'private, no-store');assert.deepEqual(new Uint8Array(await r.arrayBuffer()),file);assert.deepEqual(h.calls,['af_news_media_info','token','inspect','download']);
 const invalid=harness({role:'member'});assert.equal((await invalid.read({action:'read',id:'/AfriFlow/secret.xlsx'})).status,400);assert.deepEqual(invalid.calls,[]);
 const hidden=harness({role:'member',readPublished:false});assert.equal((await hidden.read()).status,404);assert.deepEqual(hidden.calls,['af_news_media_info']);
 const customer=harness({role:'customer'});assert.equal((await customer.read()).status,403);assert.deepEqual(customer.calls,['af_news_media_info']);
});
test('changed Dropbox object must not be streamed',async()=>{
 const h=harness({role:'member',dropboxSize:25});assert.equal((await h.read()).status,409);
 const sameSize=harness({role:'member',dropboxHash:'e'.repeat(64)});assert.equal((await sameSize.read()).status,409);
});
test('SQL guarantees registry registration service-only and membership checked before lookup',()=>{
 const sql=fs.readFileSync('supabase/migrations/20261226203604_member_news_dropbox_media.sql','utf8');
 assert.match(sql,/alter table af_app_state\.member_news_media enable row level security/);
 assert.match(sql,/revoke all on function public\.af_register_news_media\(uuid,text,integer,text\) from public,anon,authenticated/);
 assert.match(sql,/grant execute on function public\.af_register_news_media\(uuid,text,integer,text\) to service_role/);
 assert.match(sql,/p\.access_mode='shareholder_approved'/);
 assert.match(sql,/i\.v->'media'->>'id'=m\.id::text/);
 assert.match(sql,/item->'media'=jsonb_build_object\('id',m\.id,'mime',m\.mime,'size',m\.size\)/);
});

test('private root enforced, shared folders denied, first upload alone may create the private folder',async()=>{
 const shared=harness({shared:true});assert.equal((await shared.upload()).status,503);assert.ok(!shared.calls.includes('upload'));
 const hidden=harness({role:'member',shared:true});assert.equal((await hidden.read()).status,503);assert.ok(!hidden.calls.includes('download'));
 const absent=harness({folderExists:false});assert.equal((await absent.upload()).status,201);assert.deepEqual(absent.calls,['af_is_admin','token','space','inspect','folder','inspect','upload','af_register_news_media']);
 const status=harness({folderExists:false});const response=await status.read({action:'status'});assert.equal(response.status,200);assert.deepEqual(await response.json(),{connected:true,privateFolder:'absent',used:100,allocated:1000,requiredScopes:null});assert.ok(!status.calls.includes('folder'));
 const denied=harness({role:'member'});assert.equal((await denied.read({action:'status'})).status,403);assert.deepEqual(denied.calls,['af_is_admin']);
});
test('new JPEG and GIF signatures are accepted, malformed images rejected',async()=>{
 const jpeg=new Uint8Array(24);jpeg.set([255,216,255]);jpeg.set([255,217],22);
 const gif=new Uint8Array(24);gif.set([71,73,70,56,57,97]);gif[23]=59;
 for(const [bytes,mime] of [[jpeg,'image/jpeg'],[gif,'image/gif']]){
  const h=harness();const r=await h.upload(bytes,mime);assert.equal(r.status,201);assert.equal((await r.json()).media.mime,mime);
  const bad=harness();assert.equal((await bad.upload(file,mime)).status,415);assert.ok(!bad.calls.includes('token'));
 }
});

test('quota is checked before any Dropbox write',async()=>{const no=harness({quotaOk:false});assert.equal((await no.upload()).status,503);assert.ok(!no.calls.includes('upload'));const full=harness({quotaUsed:990});assert.equal((await full.upload()).status,507);assert.ok(!full.calls.includes('folder'));assert.ok(!full.calls.includes('upload'))});

test('YouTube preview only by MFA admin, only canonical video IDs, no Dropbox writes, no embedded HTML',async()=>{
 const url='https://youtube.com/shorts/9TPfYKji-BM?is=private-tracking';
 const h=harness();const result=await h.read({action:'link-preview',url});assert.equal(result.status,200);
 assert.deepEqual(await result.json(),{title:'Vidéo de Noël',author:'Chaîne test'});
 assert.deepEqual(h.calls,['af_is_admin','oembed']);
 const thumb=await h.read({action:'link-thumbnail',url});assert.equal(thumb.status,200);assert.equal(thumb.headers.get('content-type'),'application/octet-stream');
 assert.deepEqual(h.calls,['af_is_admin','oembed','af_is_admin','thumbnail']);
 const member=harness({role:'member'});assert.equal((await member.read({action:'link-preview',url})).status,403);assert.deepEqual(member.calls,['af_is_admin']);
 const mfa=harness({secondFactor:true});assert.equal((await mfa.read({action:'link-thumbnail',url})).status,403);assert.deepEqual(mfa.calls,[]);
 for(const bad of ['https://youtube.com.evil.example/watch?v=9TPfYKji-BM','https://youtube.com@evil.example/watch?v=9TPfYKji-BM','https://127.0.0.1/','http://youtube.com/watch?v=9TPfYKji-BM','https://youtube.com:444/watch?v=9TPfYKji-BM','https://www.youtube.com/watch?v=9TPfYKji-BM&v=aaaaaaaaaaa','https://youtu.be/9TPfYKji-BM%2Fetc']){
  const probe=harness();assert.equal((await probe.read({action:'link-preview',url:bad})).status,400,bad);assert.deepEqual(probe.calls,['af_is_admin']);
 }
 const redirect=harness({providerMode:'redirect'});assert.equal((await redirect.read({action:'link-preview',url})).status,503);assert.deepEqual(redirect.calls,['af_is_admin','oembed']);
 const bad=harness({providerMode:'bad-mime'});assert.equal((await bad.read({action:'link-thumbnail',url})).status,404);
});

test('new SDK binary transport requires supported MIME, rejects empty body and mismatch before Dropbox',async()=>{
 const good=harness();const r=await good.upload(file,'application/octet-stream',{'x-af-media-mime':'audio/mpeg'});
 assert.equal(r.status,201);assert.equal((await r.json()).media.mime,'audio/mpeg');
 for(const [bytes,ctype,mime,expected] of [[new Uint8Array(0),'application/octet-stream','audio/mpeg',400],[file,'application/octet-stream','text/html',415],[file,'application/octet-stream','',415],[file,'audio/mp4','audio/mpeg',415],[new Uint8Array(8*1024*1024+1),'application/octet-stream','audio/mpeg',413]]){
  const h=harness();assert.equal((await h.upload(bytes,ctype,{'x-af-media-mime':mime})).status,expected);
  assert.ok(!h.calls.includes('token'));
 }
 const h=harness();const empty=await h.upload(file,'application/octet-stream',{'x-af-media-mime':'audio/mpeg','Content-Length':'0'});assert.equal(empty.status,400);
});
