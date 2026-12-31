const { PGlite } = await import(process.env.AF_GOV_PGLITE_MODULE || '@electric-sql/pglite');
import fs from 'node:fs';
import assert from 'node:assert/strict';
const db=new PGlite();
const A='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',B='bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb',C='cccccccc-cccc-4ccc-accc-cccccccccccc',D='dddddddd-dddd-4ddd-addd-dddddddddddd';
await db.exec(`
create role anon;create role authenticated;create role service_role;
create schema auth;
create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,deleted_at timestamptz,banned_until timestamptz);
create table auth.mfa_factors(user_id uuid,factor_type text,status text);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('af.user',true),'')::uuid $$;
create function auth.jwt() returns jsonb language sql stable as $$ select '{"aal":"aal2"}'::jsonb $$;
create function public.af_email() returns text language sql stable as $$ select lower(email) from auth.users where id=auth.uid() $$;
create function public.af_is_admin() returns boolean language sql stable as $$ select auth.uid()='aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa'::uuid $$;
create function public.af_is_meeting_scheduler() returns boolean language sql stable as $$ select auth.uid()='cccccccc-cccc-4ccc-accc-cccccccccccc'::uuid $$;
create table public.afriflow_market_profiles(user_id uuid primary key,access_mode text);
create table public.afriflow_member_directory(user_id uuid primary key,display_name text,first_name text,last_name text);
create table public.afriflow_state(key text primary key,value jsonb);
create table public.afriflow_attendance_events(id uuid primary key default gen_random_uuid(),meeting_id text,member_email text,kind text,request_id uuid,outcome text,created_at timestamptz default now());
create table public.afriflow_meeting_media_events(meeting_id text,user_id uuid,kind text);
insert into auth.users select x::uuid,x||'@example.invalid',now(),null,null from unnest(array['aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa','bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb','cccccccc-cccc-4ccc-accc-cccccccccccc','dddddddd-dddd-4ddd-addd-dddddddddddd']) x;
insert into public.afriflow_market_profiles values('bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb','shareholder_approved'),('cccccccc-cccc-4ccc-accc-cccccccccccc','collaborator'),('dddddddd-dddd-4ddd-addd-dddddddddddd','shareholder_approved');
`);
await db.exec(fs.readFileSync('supabase/migrations/20261221023603_afriflow_private_participation.sql','utf8'));
await db.exec(fs.readFileSync('supabase/migrations/20261231165935_afriflow_shareholder_governance_preview.sql','utf8'));
const as=async id=>{await db.exec('reset role');await db.query("select set_config('af.user',$1,false)",[id]);await db.exec('set role authenticated')};
const rpc=async(action,payload={})=>(await db.query('select public.af_shareholder_governance($1,$2::jsonb) as r',[action,JSON.stringify(payload)])).rows[0].r;
await as(A);
assert.equal((await rpc('members')).members.length,2);
await rpc('configure',{absence_bps:200,manual_bps:300,cap_bps:500,justification_hours:24,reason:"Test barème prospectif"});
const fin={owner_id:B,previous_revision:'',confirm:'verified_registry',shares:2,subscription_xof:20000,total_shares:20,total_capital_xof:200000,source_date:'2026-12-31',source_revision:'registre-test-1',installments:[{installment_no:1,due_date:'2027-01-31',amount_xof:10000,paid_xof:3000,payment_reference:'TEST-01'}]};
await rpc('save_finance',fin);
assert.equal((await rpc('member',{owner_id:B})).participation.shares,2);
await assert.rejects(rpc('save_finance',fin),/actualisez/);
await as(B);
assert.equal((await rpc('self')).installments[0].paid_xof,3000);
await assert.rejects(rpc('member',{owner_id:D}));
await assert.rejects(rpc('members'));
await assert.rejects(rpc('save_finance',fin));
await assert.rejects(rpc('sanction',{owner_id:D,id:'00000000-0000-4000-8000-000000000001',reason:'test sanction'}));
await as(C);
assert.equal((await rpc('review',{owner_id:B})).participation,null);
await assert.rejects(rpc('member',{owner_id:B}));
await rpc('sanction',{owner_id:B,id:'00000000-0000-4000-8000-000000000001',reason:'test sanction'});
await rpc('sanction',{owner_id:B,id:'00000000-0000-4000-8000-000000000001',reason:'test sanction'});
await as(B);
assert.equal((await rpc('self',{from:'2020-01-01',to:'2020-12-31'})).sanctions.length,0);
assert.equal((await rpc('self')).sanctions.length,1);
await as(A);
await rpc('reverse',{owner_id:B,id:'00000000-0000-4000-8000-000000000001',reason:'test annulation'});
await as(B);
assert.equal((await rpc('self')).sanctions[0].reversed,true);
await db.exec('reset role');
await db.exec(`
update afri_governance.rules set effective_at=now()-interval '10 days';
insert into public.afriflow_state(key,value) values
('meet:mabsent',jsonb_build_object('title','Absence test','start',floor(extract(epoch from now()-interval '3 days')*1000),'dur',60,'invitees',jsonb_build_array('bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb@example.invalid'))),
('meet:mexcused',jsonb_build_object('title','Permission test','start',floor(extract(epoch from now()-interval '3 days')*1000),'dur',60,'invitees',jsonb_build_array('bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb@example.invalid'))),
('meet:mpresent',jsonb_build_object('title','Présent test','start',floor(extract(epoch from now()-interval '3 days')*1000),'dur',60,'invitees',jsonb_build_array('bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb@example.invalid'))),
('meet:munknown',jsonb_build_object('title','Ancienne réunion sans liste','start',floor(extract(epoch from now()-interval '3 days')*1000),'dur',60)),
('att:perm-mexcused:bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb@example.invalid','{}');
insert into public.afriflow_meeting_media_events values('mpresent','bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb','joined');
`);
await as(B);
const utc=x=>new Date(Date.now()+x*86400000).toISOString().slice(0,10);
let abs=(await rpc('self',{from:utc(-7),to:utc(0)})).absences;
assert.equal(abs.length,3);
assert.equal(abs.find(x=>x.meeting_id==='mabsent').status,'unverified_absence');
assert.equal(abs.find(x=>x.meeting_id==='mabsent').basis_points,200);
assert.equal(abs.find(x=>x.meeting_id==='mabsent').confirmed,false);
assert.equal(abs.find(x=>x.meeting_id==='mexcused').basis_points,0);
assert.equal(abs.find(x=>x.meeting_id==='mpresent').basis_points,0);
await db.exec('reset role');
await db.exec(`insert into public.afriflow_attendance_events(meeting_id,member_email,kind,outcome)
values('mabsent','bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb@example.invalid','decision','absent')`);
await as(B);
abs=(await rpc('self',{from:utc(-7),to:utc(0)})).absences;
assert.equal(abs.find(x=>x.meeting_id==='mabsent').confirmed,true);
await db.exec('reset role');
await db.exec("set role anon");
await assert.rejects(rpc('members'));
await db.exec('reset role');
console.log('SQL governance checks passed: admin/censor/member/anon, data privacy, registry writes, repeat rejection, duplicate prevention, reversal.');
await db.close();
