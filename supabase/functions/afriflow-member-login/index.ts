// Password bridge for legacy member IDs and verified professional mailbox aliases.
// This function never generates a user token with the service role.
import { createClient } from "npm:@supabase/supabase-js@2.49.10";
import { makeLoginHandler } from "./protocol.mjs";
const url=Deno.env.get("SUPABASE_URL")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,anon=Deno.env.get("SUPABASE_ANON_KEY")!;
const opts={auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}};
const db=createClient(url,service,opts);
async function rpc(name:string,args:Record<string,unknown>){const r=await db.rpc(name,args);if(r.error)throw new Error("Unavailable");return r.data;}
Deno.serve(makeLoginHandler({
 async lookup(identifier:{kind:string;key:string}){
  if(identifier.kind==="alias")return await rpc("afrimail_login_owner",{p_alias:identifier.key});
  const r=await db.from("afriflow_member_ids").select("user_id").eq("login_id",identifier.key).maybeSingle();if(r.error)throw new Error("Unavailable");return r.data?.user_id??null;
 },
 beginAttempts:(keys:string[])=>rpc("afrimail_login_attempt_begin",{p_keys:keys}),
 success:(ids:number[])=>rpc("afrimail_login_attempt_success",{p_ids:ids}),
 async getUser(id:string){const r=await db.auth.admin.getUserById(id);if(r.error&&r.error.status!==404)throw new Error("Unavailable");return r.data?.user??null;},
 async passwordSignIn(email:string,password:string,captchaToken?:string){
  const auth=createClient(url,anon,opts);return await auth.auth.signInWithPassword({email,password,options:captchaToken?{captchaToken}:undefined});
 }
}));
