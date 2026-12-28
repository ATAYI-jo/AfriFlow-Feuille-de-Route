const {PGlite}=await import(process.env.AFRIMAIL_PGLITE_MODULE || '@electric-sql/pglite');
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const db=new PGlite();
await db.exec("create role anon;create role authenticated;create role service_role bypassrls;create schema auth;create table auth.users(id uuid primary key);");
await db.exec(await readFile(new URL('../supabase/migrations/20261228003721_afrimail_private_pilot_additive.sql',import.meta.url),'utf8'));
await db.exec("insert into auth.users values ('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002')");
await db.exec("set role service_role;insert into afrimail_accounts(owner_id,mailbox,tenant_key,open_id) values ('10000000-0000-4000-8000-000000000001','demo@afriflow.cc.cd','a','o1')");
assert.equal((await db.query("select enabled from afrimail_accounts")).rows[0].enabled,false);
await assert.rejects(db.exec("insert into afrimail_accounts(owner_id,mailbox,tenant_key,open_id) values ('10000000-0000-4000-8000-000000000002','demo@afriflow.cc.cd','a','o2')"));
await assert.rejects(db.exec("insert into afrimail_accounts(owner_id,mailbox,tenant_key,open_id) values ('10000000-0000-4000-8000-000000000002','afriflow@afriflow.cc.cd','a','o2')"));
await assert.rejects(db.exec("insert into afrimail_accounts(owner_id,mailbox,tenant_key,open_id) values ('10000000-0000-4000-8000-000000000002','another@afriflow.cc.cd','a','o1')"));
await db.exec("reset role");
for(const role of ['anon','authenticated']){await db.exec('set role '+role);for(const t of ['afrimail_accounts','afrimail_oauth_states','afrimail_drafts','afrimail_sends','afrimail_pilot_admins'])await assert.rejects(db.query('select * from '+t));await db.exec("reset role")}
await db.exec("set role service_role;insert into afrimail_drafts values ('10000000-0000-4000-8000-000000000001','draft-id');insert into afrimail_sends(owner_id,draft_id,request_id,status) values ('10000000-0000-4000-8000-000000000001','draft-id','r1','unknown')");
await assert.rejects(db.exec("insert into afrimail_sends(owner_id,draft_id,request_id,status) values ('10000000-0000-4000-8000-000000000001','draft-id','r2','unknown')"));
await db.close();console.log('PASS SQL: migration, default disabled, unique address and Lark identity, reserved account, no client grants, idempotency');
