// Run explicitly with @electric-sql/pglite installed outside the project.
// A disposable PostgreSQL WASM database; no remote Supabase connections.
const {PGlite}=require(process.env.PGLITE_PATH||'@electric-sql/pglite');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const db=new PGlite();
const admin='00000000-0000-4000-8000-000000000001',member='00000000-0000-4000-8000-000000000002',client='00000000-0000-4000-8000-000000000003',pending='00000000-0000-4000-8000-000000000004',collab='00000000-0000-4000-8000-000000000005';
const ids=[admin,member,client,pending,collab];
const refs=['00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000102','00000000-0000-4000-8000-000000000103','00000000-0000-4000-8000-000000000104','00000000-0000-4000-8000-000000000105'];
const formats=['video/mp4','audio/mpeg','audio/mp4','image/jpeg','image/gif'];
const hash='f'.repeat(64),gif='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const rows=async(sql,params=[]) => (await db.query(sql,params)).rows;
const first=async(sql,params=[]) => (await rows(sql,params))[0];
const claim=async(uid='',aal='aal2')=>{
 await db.exec('reset role; set role authenticated;');
 await db.query("select set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claims',$2,false)",[uid,JSON.stringify({sub:uid,email:uid===admin?'admin@example.invalid':'member@example.invalid',aal})]);
};
const save=async(rev,items)=>first('select public.af_save_member_news($1,$2::jsonb) as revision',[rev,JSON.stringify(items)]);
const lookup=async(id)=>first('select public.af_news_media_info($1::uuid) as media',[id]);
(async()=>{
 try{
 await db.exec(`
 create role anon;create role authenticated;create role service_role;
 create schema auth;create schema af_app_state;
 grant usage on schema auth,public to anon,authenticated,service_role;
 create table auth.users(id uuid primary key,email text);
 create table auth.mfa_factors(user_id uuid,status text,factor_type text);
 create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create function auth.jwt() returns jsonb language sql stable as $$select coalesce(nullif(current_setting('request.jwt.claims',true),''),'{}')::jsonb$$;
 create function public.af_email() returns text language sql stable as $$select lower(auth.jwt()->>'email')$$;
 create table public.afriflow_market_profiles(user_id uuid primary key references auth.users,access_mode text);
 create table public.afriflow_admins(email text primary key);
 create table public.afriflow_member_directory(user_id uuid primary key,first_name text,last_name text,display_name text);
 insert into public.afriflow_admins values ('admin@example.invalid');
 `);
 for(let i=0;i<ids.length;i++)await db.query('insert into auth.users values($1,$2)',[ids[i],i===0?'admin@example.invalid':'member'+i+'@example.invalid']);
 await db.query("insert into auth.mfa_factors values($1,'verified','totp')",[admin]);
 for(let i=1;i<ids.length;i++)await db.query('insert into public.afriflow_market_profiles values($1,$2)',[ids[i],['','shareholder_approved','client','shareholder_pending','collaborator'][i]]);
 await db.exec(fs.readFileSync('supabase/migrations/20261219140657_admin_enrolled_totp_assurance.sql','utf8'));
 for(const f of ['20261226164000_member_news.sql','20261226170500_member_news_photos_and_links.sql','20261226172000_member_news_gif.sql','20261226173800_member_news_receipts.sql'])await db.exec(fs.readFileSync('supabase/migrations/'+f,'utf8'));
 const legacy=[{title:'Ancien GIF',body:'',image:gif},{title:'Ancienne annonce',body:'Texte'}];
 await claim(admin);assert.equal((await save(1,legacy)).revision,2);
 await claim(member);await db.query("select public.af_news_receipt(2,1,'mobile','display')");
 await db.exec('reset role');
 const initial=await first('select * from af_app_state.member_news');
 const initialReceipt=await first('select count(*)::int as n from af_app_state.news_receipts');assert.equal(initialReceipt.n,1);
 // Apply the exact reviewed SQL in the local disposable DB.
 await db.exec(fs.readFileSync('supabase/migrations/20261226203604_member_news_dropbox_media.sql','utf8'));
 const unchanged=await first('select * from af_app_state.member_news');assert.deepEqual(unchanged,initial);
 console.log('PASS migration preserves existing legacy GIF, revisions, announcement identifiers and receipts');
 await claim(admin);
 await assert.rejects(db.query('select public.af_register_news_media($1::uuid,$2,$3,$4)',[refs[0],formats[0],24,hash]),e=>e.code==='42501');
 await assert.rejects(db.query('select * from af_app_state.member_news_media'),e=>e.code==='42501');
 await db.exec('reset role; set role service_role');
 const media=[];
 for(let i=0;i<refs.length;i++){const ref=(await first('select public.af_register_news_media($1::uuid,$2,$3,$4) as media',[refs[i],formats[i],24,hash])).media;media.push(ref);assert.deepEqual(Object.keys(ref).sort(),['id','mime','size'])}
 await assert.rejects(db.query('select public.af_register_news_media($1::uuid,$2,$3,$4)', ['00000000-0000-4000-8000-000000000106','image/gif',3*1024*1024+1,hash]),e=>e.code==='23514');
 await claim(member);assert.equal((await lookup(refs[0])).media,null);
 await claim(admin);assert.equal((await lookup(refs[0])).media,null);
 console.log('PASS only service may register; unpublished file IDs expose nothing including to admin');
 const announcements=legacy.concat(media.map((m,i)=>({title:'Nouveau '+i,body:'',media:m})));
 await claim(admin,'aal1');await assert.rejects(save(2,announcements),e=>e.code==='42501');
 await claim(admin);
 const wrongRef={...media[0],size:25};
 await assert.rejects(save(2,[{title:'wrong',body:'',media:wrongRef}]));
 await assert.rejects(save(2,[{title:'forged',body:'',media:{...media[0],path:'/secret'}}]));
 await assert.rejects(save(2,[{title:'both',body:'',media:media[0],image:gif}]));
 await assert.rejects(save(2,[{title:'unknown',body:'',media:{id:'00000000-0000-4000-8000-000000000109',mime:'image/gif',size:24}}]));
 await assert.rejects(save(1,announcements));
 assert.equal((await save(2,announcements)).revision,3);
 console.log('PASS admin MFA, descriptor registry, stale revision, arbitrary paths and mixed data rejection');
 await claim(member);
 const news=(await first('select public.af_member_news() as news')).news;assert.equal(news.revision,3);assert.deepEqual(news.items,announcements);
 for(const ref of media)assert.deepEqual((await lookup(ref.id)).media,{...ref,hash});
 await assert.rejects(save(3,legacy),e=>e.code==='42501');
 const since=(await first('select public.af_member_news_since(3) as news')).news;assert.deepEqual(since,{revision:3});
 for(const who of [client,pending,collab]){await claim(who);await assert.rejects(lookup(refs[0]),e=>e.code==='42501');await assert.rejects(first('select public.af_member_news()'),e=>e.code==='42501')}
 await db.exec('reset role; set role anon');await assert.rejects(lookup(refs[0]),e=>e.code==='42501');
 console.log('PASS approved shareholders only can read all five formats; anonymous/client/pending/collaborator denied');
 await db.exec('reset role');
 const kept=await first('select announcement_ids from af_app_state.member_news');assert.equal(kept.announcement_ids[0],initial.announcement_ids[0]);
 assert.equal((await first('select count(*)::int as n from af_app_state.news_receipts')).n,1);
 await db.query("update public.afriflow_market_profiles set access_mode='shareholder_pending' where user_id=$1",[member]);
 await claim(member);await assert.rejects(lookup(refs[0]),e=>e.code==='42501');
 await db.exec('reset role');await db.query("update public.afriflow_market_profiles set access_mode='shareholder_approved' where user_id=$1",[member]);
 await claim(admin);assert.equal((await save(3,legacy)).revision,4);
 await claim(member);assert.equal((await lookup(refs[0])).media,null);
 console.log('PASS withdrawal, role revocation and prior receipt preservation');
 await db.exec('reset role');await db.exec(fs.readFileSync('supabase/migrations/20261226205341_member_news_external_links.sql','utf8'));
 await claim(admin);
 for(const bad of ['javascript:alert(1)','http://example.com','https://localhost/a','https://127.0.0.1','https://example.com@evil.example','https://example.com:8443','https://example.com/%0A','https://example.com/%5C','https://example.com/%xy','https://foo.internal/a','https://example.com\\evil.com','https://example.com/é']){
  await assert.rejects(save(4,[{title:'',body:'',external_url:bad}]),/invalid external URL/,bad);
 }
 const links=[{title:'',body:'',external_url:'https://example.com/article?q=afri%20flow'},{title:'Vidéo',body:'Description',external_url:'https://youtube.com/shorts/9TPfYKji-BM',media:media[3]},...legacy];
 assert.equal((await save(4,links)).revision,5);
 await claim(member);assert.deepEqual((await first('select public.af_member_news() as news')).news.items,links);
 await assert.rejects(save(5,legacy),e=>e.code==='42501');
 console.log('PASS HTTPS links and media references, malicious URLs rejected, link only card, approved member access and legacy retained');

 }finally{await db.close()}
})().catch(err=>{console.error(err);process.exit(1)});
