import { createClient } from "npm:@supabase/supabase-js@2.49.10";
import { extractText, getDocumentProxy } from "npm:unpdf@0.12.1";
// Private identity vault: birth date -> owner profile field only;
// passport -> AES-GCM ciphertext, decryptable only here for owner/admin.
// Values are never logged and never returned except on an audited read.
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: {
    "Content-Type": "application/json", "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Access-Control-Allow-Origin": "https://afriflow.pages.dev",
    "Access-Control-Allow-Headers": "authorization,apikey,content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS" } });
}
async function key() {
  const raw = Deno.env.get("AFRIFLOW_IDENTITY_KEY") || "";
  let bytes: Uint8Array;
  try { bytes = unb64(raw); } catch { throw new Error("key"); }
  if (bytes.length !== 32) throw new Error("key");
  return crypto.subtle.importKey("raw", bytes, "AES-GCM", false, ["encrypt", "decrypt"]);
}
async function seal(owner: string, value: string) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: enc.encode("af-identity-v1:" + owner) },
    await key(), enc.encode(value));
  return { passport_ciphertext: b64(new Uint8Array(ct)), passport_iv: b64(iv) };
}
async function open(owner: string, row: { passport_ciphertext: string; passport_iv: string }) {
  const pt = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: unb64(row.passport_iv),
      additionalData: enc.encode("af-identity-v1:" + owner) },
    await key(), unb64(row.passport_ciphertext));
  return dec.decode(pt);
}
const validDate = (s: unknown): s is string =>
  typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) &&
  !Number.isNaN(Date.parse(s + "T00:00:00Z")) && s >= "1900-01-01" &&
  s <= new Date().toISOString().slice(0, 10);
const validPassport = (s: unknown): s is string =>
  typeof s === "string" && /^[A-Za-z0-9][A-Za-z0-9 -]{4,31}$/.test(s.trim());


const normName = (x: unknown) => String(x || "").normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/saquadogo/g, "saouadogo")
  .replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
const nameWords = (x: unknown) => new Set(normName(x).split(" ").filter(w => w.length > 2));
async function dropboxToken() {
  const r = await fetch("https://api.dropboxapi.com/oauth2/token", { method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "refresh_token",
      refresh_token: Deno.env.get("DROPBOX_REFRESH_TOKEN") || "",
      client_id: Deno.env.get("DROPBOX_APP_KEY") || "",
      client_secret: Deno.env.get("DROPBOX_APP_SECRET") || "" }) });
  if (!r.ok) throw new Error("dropbox_auth");
  return (await r.json()).access_token as string;
}
async function statutsRecords() {
  const root = (Deno.env.get("DROPBOX_ROOT") || "/AfriFlow").replace(/\/$/, "");
  const token = await dropboxToken();
  const r = await fetch("https://content.dropboxapi.com/2/files/download", { method: "POST",
    headers: { Authorization: "Bearer " + token,
      "Dropbox-API-Arg": JSON.stringify({ path: root + "/Messagerie/SENI Yizoumi/1_Statuts_AFRILOV_1.pdf" }) } });
  if (!r.ok) throw new Error("dropbox_download");
  const pdf = await getDocumentProxy(new Uint8Array(await r.arrayBuffer()));
  const { text } = await extractText(pdf, { mergePages: true });
  const flat = String(text).replace(/\s+/g, " ");
  const re = /(?:Monsieur|Madame)\s+(.+?),\s+demeurant.*?n[ée]e?\s+le\s+(\d{2})\/(\d{2})\/(\d{4}).*?titulaire\s+(?:du\s+)?(?:passeport|de la CNIB)\s+N°\s*([A-Za-z0-9]+)/g;
  const out: { name: string; birth_date: string; passport: string }[] = [];
  for (const m of flat.matchAll(re)) {
    if (m[1].length > 60) continue;
    out.push({ name: m[1].trim(), birth_date: `${m[4]}-${m[3]}-${m[2]}`, passport: m[5] });
  }
  return out;
}

Deno.serve(async req => {
  if (req.method === "OPTIONS") return reply({});
  if (req.method !== "POST") return reply({ error: "method" }, 405);
  const url = Deno.env.get("SUPABASE_URL")!, anon = Deno.env.get("SUPABASE_ANON_KEY")!,
    serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const auth = req.headers.get("authorization") || "";
  const caller = createClient(url, anon, { global: { headers: { Authorization: auth } } });
  const { data: { user }, error: authErr } = await caller.auth.getUser();
  if (authErr || !user) return reply({ error: "unauthorized" }, 401);
  const { data: isAdmin } = await caller.rpc("af_is_admin");
  const admin = isAdmin === true;
  const service = createClient(url, serviceKey);
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return reply({ error: "json" }, 400); }
  try { await key(); } catch { return reply({ error: "identity_key_not_configured" }, 503); }

  if (body.action === "read") {
    const owner = typeof body.owner_id === "string" ? body.owner_id : user.id;
    if (owner !== user.id && !admin) return reply({ error: "forbidden" }, 403);
    const { data: row } = await service.from("afriflow_private_identity")
      .select("passport_ciphertext,passport_iv,updated_at").eq("owner_id", owner).maybeSingle();
    const { data: profile } = await service.from("afriflow_profiles")
      .select("birth_date").eq("user_id", owner).maybeSingle();
    if (!row && !profile?.birth_date) return reply({ found: false });
    await service.from("afriflow_private_identity_audit").insert(
      { owner_id: owner, actor_id: user.id, action: owner === user.id ? "read_self" : "read_admin" });
    return reply({ found: true, birth_date: profile?.birth_date || null,
      passport: row ? await open(owner, row) : null, updated_at: row?.updated_at || null });
  }

  if (body.action === "import") {
    if (!admin) return reply({ error: "forbidden" }, 403);
    const records = Array.isArray(body.records) ? body.records.slice(0, 20) : [];
    if (!records.length) return reply({ error: "records" }, 400);
    let imported = 0, skipped = 0, conflicts = 0;
    for (const r of records as Record<string, unknown>[]) {
      const email = typeof r.email === "string" ? r.email.trim().toLowerCase() : "";
      if (!email || !validDate(r.birth_date) || !validPassport(r.passport)) { skipped++; continue; }
      const { data: profile } = await service.from("afriflow_profiles")
        .select("user_id,birth_date").eq("email", email).maybeSingle();
      if (!profile) { skipped++; continue; }
      if (profile.birth_date && profile.birth_date !== r.birth_date) { conflicts++; continue; }
      const sealed = await seal(profile.user_id, String(r.passport).trim().toUpperCase());
      const { error } = await service.from("afriflow_private_identity").upsert(
        { owner_id: profile.user_id, ...sealed, key_version: 1, source: "statuts",
          updated_by: user.id, updated_at: new Date().toISOString() }, { onConflict: "owner_id" });
      if (error) { skipped++; continue; }
      if (!profile.birth_date)
        await service.from("afriflow_profiles").update({ birth_date: r.birth_date })
          .eq("user_id", profile.user_id);
      await service.from("afriflow_private_identity_audit").insert(
        { owner_id: profile.user_id, actor_id: user.id, action: "import" });
      imported++;
    }
    return reply({ imported, skipped, conflicts });
  }

  if (body.action === "import_statuts") {
    if (!admin) return reply({ error: "forbidden" }, 403);
    let records;
    try { records = await statutsRecords(); }
    catch { return reply({ error: "statuts_unavailable" }, 502); }
    const { data: profiles } = await service.from("afriflow_profiles")
      .select("user_id,first_name,last_name,birth_date");
    let imported = 0, skipped = 0, conflicts = 0;
    const unmatched: string[] = [];
    for (const rec of records) {
      const words = nameWords(rec.name);
      const candidates = (profiles || []).filter((pr: Record<string, unknown>) => {
        const cand = nameWords(`${pr.last_name || ""} ${pr.first_name || ""}`);
        return cand.size >= 2 && ([...cand].every(w => words.has(w)) ||
          [...words].every(w => cand.has(w)));
      });
      if (candidates.length !== 1 || !validDate(rec.birth_date) || !validPassport(rec.passport)) {
        skipped++; unmatched.push(rec.name); continue;
      }
      const profile = candidates[0];
      if (profile.birth_date && profile.birth_date !== rec.birth_date) {
        conflicts++; unmatched.push(rec.name); continue;
      }
      const sealed = await seal(profile.user_id, rec.passport.trim().toUpperCase());
      const { error } = await service.from("afriflow_private_identity").upsert(
        { owner_id: profile.user_id, ...sealed, key_version: 1, source: "statuts",
          updated_by: user.id, updated_at: new Date().toISOString() }, { onConflict: "owner_id" });
      if (error) { skipped++; unmatched.push(rec.name); continue; }
      if (!profile.birth_date)
        await service.from("afriflow_profiles").update({ birth_date: rec.birth_date })
          .eq("user_id", profile.user_id);
      await service.from("afriflow_private_identity_audit").insert(
        { owner_id: profile.user_id, actor_id: user.id, action: "import" });
      imported++;
    }
    return reply({ parsed: records.length, imported, skipped, conflicts, unmatched });
  }
  return reply({ error: "action" }, 400);
});
