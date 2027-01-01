// Isolated provider adapter. Not an Edge entrypoint and not deployed.
// A durable server-side claim must precede every create. Never retry a write
// whose outcome is unknown. A contact is not proof of an active mailbox.
const BASE = "https://open.larksuite.com/open-apis";
export class ProvisionError extends Error {
  constructor(code, {uncertain = false} = {}) {
    super(code); this.code = code; this.uncertain = uncertain;
  }
}
const fail = (code, uncertain = false) => { throw new ProvisionError(code, {uncertain}); };
const normalized = (v) => typeof v === "string" ? v.trim().toLowerCase() : "";
const mailboxPattern = /^[a-z0-9]+(?:[.-][a-z0-9]+)*@afriflow\.cc\.cd$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const blocked = /^(afriflow|contact|admin|censeur|support|postmaster|abuse|root|security|webmaster|info|mail|noreply|no-reply)@/;
const stringId = /^ou_[A-Za-z0-9]+$/;
const deptPattern = /^od-[A-Za-z0-9]+$/;
export function validateClaim(claim) {
  if (!claim || !uuidPattern.test(claim.owner_id) || !claim.member_confirmed_at ||
      !Number.isFinite(Date.parse(claim.member_confirmed_at)) || claim.eligible !== true ||
      claim.auth_email_verified !== true || claim.status !== "pending" ||
      !claim.claim_id || claim.mapping_exists !== false) fail("unconfirmed_or_ineligible");
  const mailbox = normalized(claim.prefix + "@afriflow.cc.cd");
  const personal = normalized(claim.destination);
  if (!mailboxPattern.test(mailbox) || blocked.test(mailbox) ||
      mailbox.split("@")[0].length > 63 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(personal) ||
      personal.endsWith("@afriflow.cc.cd") || personal !== normalized(claim.auth_email)) {
    fail("invalid_identity");
  }
  const name = String(claim.name || "").trim();
  if (!name || [...name].length > 64 || /[\u0000-\u001f]/.test(name)) fail("invalid_member_name");
  return {mailbox, personal, name, external_id: "afw_"+claim.owner_id.replace(/-/g,"")};
}
export function checkInventory(rows, identity, maxFreeMembers) {
  if (!Array.isArray(rows) || !Number.isInteger(maxFreeMembers) || maxFreeMembers <= 0 ||
      rows.length >= maxFreeMembers) fail("inventory_or_capacity_unverified");
  const ids = new Set();
  for (const row of rows) {
    if (!row || !stringId.test(row.open_id) || ids.has(row.open_id) ||
      !Object.hasOwn(row,"email") || !Object.hasOwn(row,"enterprise_email") ||
      typeof row.email !== "string" || typeof row.enterprise_email !== "string") {
      // A missing/hidden field cannot establish availability, fail closed.
      fail("inventory_or_mailbox_visibility_unverified");
    }
    ids.add(row.open_id);
    if ([row.email,row.enterprise_email].some(x => [identity.mailbox,identity.personal].includes(normalized(x))) ||
        row.user_id === identity.external_id) fail("existing_provider_identity");
  }
}
// inventory must represent the complete tenant, including root and descendants,
// be freshly fetched by the trusted server, and include both email fields.
export async function provisionContact({claim, inventory, maxFreeMembers, enabled,
  appId, appSecret, department, fetcher = fetch}) {
  const identity = validateClaim(claim);
  if (enabled !== true) fail("provisioning_disabled");
  if (!deptPattern.test(department) || !appId || !appSecret) fail("provider_configuration_unverified");
  checkInventory(inventory,identity,maxFreeMembers);
  const authRes = await fetcher(BASE+"/auth/v3/tenant_access_token/internal", {
    method:"POST", headers:{"content-type":"application/json"},
    body:JSON.stringify({app_id:appId,app_secret:appSecret}), redirect:"error",
    signal:AbortSignal.timeout(15000)
  }).catch(()=>null);
  const auth = await authRes?.json().catch(()=>null);
  if (!authRes?.ok || auth?.code !== 0 || !auth.tenant_access_token) fail("provider_auth_unavailable");
  // No mobile, employee license, password, quota upgrade, or role change.
  // Recovery email is the already verified personal login.
  let response;
  try {
    response = await fetcher(BASE+"/contact/v3/users?user_id_type=open_id&department_id_type=open_department_id&client_token="+encodeURIComponent(claim.claim_id), {
      method:"POST", headers:{"content-type":"application/json", authorization:"Bearer "+auth.tenant_access_token},
      body:JSON.stringify({name:identity.name,email:identity.personal,enterprise_email:identity.mailbox,
        user_id:identity.external_id,department_ids:[department],employee_type:1,mobile_visible:false}),
      redirect:"error",signal:AbortSignal.timeout(15000)
    });
  } catch { fail("provider_outcome_unknown",true); }
  const result = await response.json().catch(()=>null);
  if (!result || typeof result.code !== "number" || response.status >= 500) fail("provider_outcome_unknown",true);
  if (!response.ok || result.code !== 0) {
    // Store only the numeric provider error, never its raw payload or PII.
    fail(Number.isSafeInteger(result.code)&&result.code>0?"provider_rejected_"+result.code:"provider_rejected");
  }
  const contact = result.data?.user;
  if (!contact || !stringId.test(contact.open_id)) fail("provider_contact_created_unverified",true);
  // Create response can be sparse; re-read only the target department with
  // the existing short-lived token. Do not retry the create operation.
  const exact = row => row?.open_id===contact.open_id && normalized(row.email)===identity.personal && normalized(row.enterprise_email)===identity.mailbox;
  if (!exact(contact) || !Array.isArray(contact.department_ids) || !contact.department_ids.includes(department)) {
    if ((typeof contact.email==="string" && normalized(contact.email)!==identity.personal) ||
        (typeof contact.enterprise_email==="string" && normalized(contact.enterprise_email)!==identity.mailbox)) fail("provider_contact_created_unverified",true);
    try {
      let pageToken="",seen=new Set(),matched=false;
      do {
        const q=new URLSearchParams({department_id:department,department_id_type:"open_department_id",user_id_type:"open_id",page_size:"50",...(pageToken?{page_token:pageToken}:{})});
        const rr=await fetcher(BASE+"/contact/v3/users/find_by_department?"+q,{method:"GET",headers:{authorization:"Bearer "+auth.tenant_access_token},redirect:"error",signal:AbortSignal.timeout(15000)});
        const jj=await rr.json();if(!rr.ok||jj.code!==0||!Array.isArray(jj.data?.items)||typeof jj.data.has_more!=="boolean")fail("provider_contact_created_unverified",true);
        matched=matched||jj.data.items.some(exact);
        if(!jj.data.has_more)break;
        pageToken=jj.data.page_token;if(typeof pageToken!=="string"||!pageToken||seen.has(pageToken)||seen.size>=20)fail("provider_contact_created_unverified",true);seen.add(pageToken);
      } while(true);
      if(!matched)fail("provider_contact_created_unverified",true);
    } catch {fail("provider_contact_created_unverified",true);}
  }
  // The actual mailbox must be verified via individual OAuth. Do not write
  // an enabled afrimail_accounts row or report mailbox_created here.
  return {status:"awaiting_mailbox_verification",open_id:contact.open_id,mailbox:identity.mailbox};
}

// Fetch only contact metadata, never mailbox contents. Fail closed on missing
// pages or schema. No list-by-email lookup that requires an extra scope.
export async function collectInventory({appId,appSecret,department,pilotOpenId,fetcher=fetch}) {
  if (!deptPattern.test(department) || !stringId.test(pilotOpenId)) fail("provider_configuration_unverified");
  let response = await fetcher(BASE+"/auth/v3/tenant_access_token/internal",{
    method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify({app_id:appId,app_secret:appSecret}),redirect:"error",signal:AbortSignal.timeout(15000)
  }).catch(()=>null);
  const auth=await response?.json().catch(()=>null);
  if (!response?.ok||auth?.code!==0||!auth.tenant_access_token) fail("provider_auth_unavailable");
  const read=async(path,params)=>{
    let pageToken="",items=[],seen=new Set();
    do {
      const q = new URLSearchParams({...params,page_size:"50",...(pageToken?{page_token:pageToken}:{})});
      const r=await fetcher(BASE+path+"?"+q,{method:"GET",headers:{authorization:"Bearer "+auth.tenant_access_token},redirect:"error",signal:AbortSignal.timeout(15000)}).catch(()=>null);
      const data=await r?.json().catch(()=>null);
      if(!r?.ok||data?.code!==0||!Array.isArray(data.data?.items)||typeof data.data.has_more!=="boolean")fail("provider_inventory_unavailable");
      items.push(...data.data.items);
      if(items.length>1000)fail("provider_inventory_unavailable");
      if(!data.data.has_more)break;
      pageToken=data.data.page_token;
      if(typeof pageToken!=="string"||!pageToken||seen.has(pageToken)||seen.size>=20)fail("provider_inventory_unavailable");
      seen.add(pageToken);
    }while(true);
    return items;
  };
  const departments=await read("/contact/v3/departments/0/children",{department_id_type:"open_department_id",fetch_child:"true"});
  // The released Lark API can return only the open department ID. The configured
  // ID is independently verified against the admin console. Reject a visible
  // contradictory name, but do not require a separate name-reading permission.
  if(!departments.some(d=>d.open_department_id===department&&(!d.name||d.name==="Membres AfriFlow")))fail("provider_department_unverified");
  const ids=new Set(["0"]);
  for(const d of departments){if(!deptPattern.test(d.open_department_id)||ids.has(d.open_department_id))fail("provider_inventory_unavailable");ids.add(d.open_department_id);}
  const users=new Map();
  for(const id of ids){
    const members=await read("/contact/v3/users/find_by_department",{department_id:id,department_id_type:"open_department_id",user_id_type:"open_id"});
    for(const row of members){
      if(!row||!stringId.test(row.open_id))fail("provider_inventory_unavailable");
      const prior=users.get(row.open_id);
      if(prior&&(prior.email!==row.email||prior.enterprise_email!==row.enterprise_email))fail("provider_inventory_unavailable");
      users.set(row.open_id,row);
    }
  }
  if(!users.has(pilotOpenId))fail("provider_tenant_unverified");
  return [...users.values()];
}
