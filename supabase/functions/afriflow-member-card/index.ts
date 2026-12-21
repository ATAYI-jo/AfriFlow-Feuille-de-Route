import { createClient } from "npm:@supabase/supabase-js@2.49.10";
import qrcode from "npm:qrcode-generator@1.4.4";
import { needsSecondFactor } from "../_shared/second-factor.ts";
import { makeMemberCardHandler } from "./protocol.mjs";

const origin=Deno.env.get("AF_CARD_SITE_ORIGIN") ||
  (Deno.env.get("SUPABASE_URL")==="https://jgvwdpzevghfavmpjbqp.supabase.co" ? "https://afriflow.pages.dev" : "");
if(!origin)throw new Error("AF_CARD_SITE_ORIGIN is required");
const db=createClient(Deno.env.get("SUPABASE_URL")!,Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,{auth:{persistSession:false,autoRefreshToken:false}});
function checked<T>(result:{data:T,error:unknown}):T{if(result.error)throw new Error("Profile verification unavailable");return result.data;}
Deno.serve(makeMemberCardHandler({
 origin,
 async identity(header:string){
   if(!/^Bearer [^\s]+$/i.test(header))return null;
   const bearer=header.slice(7);
   const {data:{user},error}=await db.auth.getUser(bearer);
   return !error&&user?.id&&user.email_confirmed_at&&!needsSecondFactor(user.factors,bearer)?user.id:null;
 },
 async allow(p_bucket:number){return checked(await db.rpc("af_card_scan_allowed",{p_bucket}))===true;},
 async lookup(p_viewer:string,p_digest:string){return checked(await db.rpc("af_card_share_lookup",{p_viewer,p_digest}));},
 async status(p_owner:string){return checked(await db.rpc("af_card_share_owner",{p_owner}));},
 async issue(p_owner:string,p_digest:string,p_token:string){return checked(await db.rpc("af_card_share_issue",{p_owner,p_digest,p_token}));},
 async revoke(owner:string){checked(await db.from("af_card_share").delete().eq("owner_id",owner));},
 qr(url:string){const qr=qrcode(0,"M");qr.addData(url);qr.make();return qr.createSvgTag(4,16);}
}));
