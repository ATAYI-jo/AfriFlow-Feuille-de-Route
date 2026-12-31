import {Backend,Failure,response,isAllowedOrigin,enabled} from "./backend.ts";
import {ProvisionError,collectInventory,provisionContact} from "./provider.mjs";
const env=(k:string)=>Deno.env.get(k);
Deno.serve(async(req)=>{
 if(!isAllowedOrigin(req.headers.get("origin")))return response(req,{error:"origin_denied"},403);
 if(req.method==="OPTIONS")return response(req,{});
 if(req.method!=="POST")return response(req,{error:"method_not_allowed"},405);
 let claim:any=null;let backend:Backend|null=null;let providerOpenId:string|null=null;
 try{
  backend=new Backend(env);const user=await backend.user(req);
  if(!enabled(env)||env("AFRIMAIL_PROVISION_ENABLED")==="false")return response(req,{status:"unavailable"});
  // Non-secret, service-role-only configuration; disable even when Lark is configured.
  const config=await backend.db("afrimail_provision_settings?singleton=eq.true&select=enabled,department_id,free_limit");
  if(config.length!==1||config[0].enabled!==true)return response(req,{status:"unavailable"});
  const appId=env("AFRIMAIL_LARK_APP_ID"),appSecret=env("AFRIMAIL_LARK_APP_SECRET"),department=config[0].department_id;
  const limit=Number(config[0].free_limit);
  if(!appId||!appSecret||!department||!Number.isInteger(limit)||limit<1||limit>20)return response(req,{status:"unavailable"});
  // Ignore all request body fields; identity and address originate only from the
  // authorized database row bound to the authenticated user.
  const prior=await backend.db("afrimail_provision_claims?owner_id=eq."+encodeURIComponent(user.id)+"&select=status");
  if(prior.length===1&&prior[0].status!=="retryable")return response(req,{status:prior[0].status==="verified"?"mailbox_created":prior[0].status==="contact_created"?"needs_connection":"pending"});
  claim=await backend.db("rpc/afrimail_claim_provision","POST",{p_owner:user.id});
  if(!claim?.claim_id)return response(req,{status:"pending"});
  const inventory=await collectInventory({appId,appSecret,department,pilotOpenId:claim.pilot_open_id});
  const result=await provisionContact({claim,inventory,maxFreeMembers:limit,enabled:true,appId,appSecret,department});
  providerOpenId=result.open_id;
  const saved=await backend.db("rpc/afrimail_provision_result","POST",{p_owner:user.id,p_claim:claim.claim_id,p_status:"contact_created",p_open_id:result.open_id});
  if(saved!==true)throw new ProvisionError("provider_contact_created_unverified",{uncertain:true});
  return response(req,{status:"needs_connection"});
 }catch(e){
  if(claim?.claim_id&&backend){
   const code=e instanceof ProvisionError?e.code:"provider_outcome_unknown";
   const definitelyBeforeWrite=["provider_configuration_unverified","provider_auth_unavailable","provider_inventory_unavailable","provider_tenant_unverified","provider_department_unverified","inventory_or_capacity_unverified","inventory_or_mailbox_visibility_unverified","unconfirmed_or_ineligible","invalid_identity","invalid_member_name","provisioning_disabled"];
   const status=e instanceof ProvisionError&&!e.uncertain?(definitelyBeforeWrite.includes(code)?"retryable":"blocked"):"unknown";
   await backend.db("rpc/afrimail_provision_result","POST",{p_owner:claim.owner_id,p_claim:claim.claim_id,p_status:status,p_failure:code,p_open_id:providerOpenId}).catch(()=>null);
  }
  return response(req,{status:claim?.claim_id?"pending":"unavailable"},e instanceof Failure?e.status:503);
 }
});
