import { createClient } from "npm:@supabase/supabase-js@2.49.10";
import { extractText, getDocumentProxy } from "npm:unpdf@0.12.1";
// Private identity vault: birth date -> owner profile field only;
// passport -> AES-GCM ciphertext, decryptable only here for owner/admin.
// Values are never logged and never returned except on an audited read.
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));
const unb64 = (s: string) => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const originSet = new Set(["https://afriflow.pages.dev", "https://atayi-jo.github.io"]);
let reqOrigin = "https://afriflow.pages.dev";
function reply(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: {
    "Content-Type": "application/json", "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Access-Control-Allow-Origin": originSet.has(reqOrigin) ? reqOrigin : "https://afriflow.pages.dev",
    "Vary": "Origin",
    // x-client-info is sent by supabase-js functions.invoke; without it the
    // browser preflight fails and the call never reaches this function.
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS" } });
}
class CodedError extends Error {
  code: string; status: number;
  constructor(code: string, status = 502) { super(code); this.code = code; this.status = status; }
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
const PARTICLES = new Set(["de", "du", "des", "la", "le", "les", "d"]);
const nameWords = (x: unknown) => new Set(normName(x).split(" ")
  .filter(w => w.length >= 2 && !PARTICLES.has(w)));
// Email local part tokens (prenom.nom@...) are an identity source too, but
// only ever used with the same uniqueness rules as a written name.
const emailWords = (x: unknown) => nameWords(String(x || "").split("@")[0].replace(/[._-]+/g, " "));
type Account = { user_id: string; label: string; email: string; birth_date: string | null;
  has_identity: boolean; sources: Set<string>[] };
function editDistance(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return 2;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++)
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[b.length];
}
// Tier 1: exact token-set equality with a known name source.
// Tier 2: one side fully contained in the other, at least 2 tokens.
// Anything weaker is only a manual suggestion, never an automatic import.
function matchTier(words: Set<string>, acc: Account): number {
  let best = 0;
  for (const cand of acc.sources) {
    if (cand.size < 2) continue;
    const candIn = [...cand].every(w => words.has(w));
    const wordsIn = [...words].every(w => cand.has(w));
    if (candIn && wordsIn) return 1;
    if (candIn || wordsIn) best = Math.max(best, 2);
  }
  return best;
}
function suggestions(words: Set<string>, accounts: Account[]) {
  return accounts.map(acc => {
    let score = 0;
    for (const cand of acc.sources) for (const w of cand) {
      if (words.has(w) && w.length >= 4) score += 2;
      else if (w.length >= 5 && [...words].some(x => x.length >= 5 && editDistance(w, x) <= 1)) score += 1;
    }
    return { acc, score };
  }).filter(x => x.score > 0).sort((a, b) => b.score - a.score).slice(0, 5)
    .map(x => ({ user_id: x.acc.user_id, label: x.acc.label, email: x.acc.email,
      has_identity: x.acc.has_identity }));
}
async function loadAccounts(service: ReturnType<typeof createClient>): Promise<Account[]> {
  const [{ data: profiles, error: pErr }, { data: directory }, { data: identities }] =
    await Promise.all([
      service.from("afriflow_profiles").select("user_id,first_name,last_name,email,birth_date"),
      service.from("afriflow_member_directory").select("user_id,first_name,last_name,display_name,email"),
      service.from("afriflow_private_identity").select("owner_id"),
    ]);
  if (pErr) throw new CodedError("db_profiles", 502);
  const hasIdentity = new Set((identities || []).map((r: Record<string, unknown>) => String(r.owner_id)));
  const byId = new Map<string, Account>();
  const ensure = (id: string) => {
    if (!byId.has(id)) byId.set(id, { user_id: id, label: "", email: "", birth_date: null,
      has_identity: hasIdentity.has(id), sources: [] });
    return byId.get(id)!;
  };
  for (const pr of profiles || []) {
    const acc = ensure(String(pr.user_id));
    acc.birth_date = pr.birth_date || null;
    if (pr.email) acc.email = String(pr.email);
    const label = `${pr.first_name || ""} ${pr.last_name || ""}`.trim();
    if (label) { acc.label = label; acc.sources.push(nameWords(label)); }
    if (pr.email) acc.sources.push(emailWords(pr.email));
  }
  for (const d of directory || []) {
    const acc = ensure(String(d.user_id));
    if (!acc.email && d.email) acc.email = String(d.email);
    const label = String(d.display_name || `${d.first_name || ""} ${d.last_name || ""}`).trim();
    if (label) { if (!acc.label) acc.label = label; acc.sources.push(nameWords(label)); }
    const alt = `${d.first_name || ""} ${d.last_name || ""}`.trim();
    if (alt && alt !== label) acc.sources.push(nameWords(alt));
    if (d.email) acc.sources.push(emailWords(d.email));
  }
  const accounts = [...byId.values()];
  for (const acc of accounts) if (!acc.label) acc.label = acc.email || "Compte sans nom";
  return accounts.sort((a, b) => a.label.localeCompare(b.label, "fr"));
}
async function importOne(service: ReturnType<typeof createClient>, actorId: string,
  acc: Account, rec: { birth_date: string; passport: string }, auditAction: string) {
  if (!validDate(rec.birth_date) || !validPassport(rec.passport)) return "invalid";
  if (acc.birth_date && acc.birth_date !== rec.birth_date) return "conflict";
  if (acc.has_identity) {
    // Never overwrite an existing passport with a different one.
    const { data: row } = await service.from("afriflow_private_identity")
      .select("passport_ciphertext,passport_iv").eq("owner_id", acc.user_id).maybeSingle();
    if (row) {
      let existing = "";
      try { existing = await open(acc.user_id, row); } catch { return "conflict"; }
      if (existing.trim().toUpperCase() !== rec.passport.trim().toUpperCase()) return "conflict";
    }
  }
  const sealed = await seal(acc.user_id, rec.passport.trim().toUpperCase());
  const { error } = await service.from("afriflow_private_identity").upsert(
    { owner_id: acc.user_id, ...sealed, key_version: 1, source: "statuts",
      updated_by: actorId, updated_at: new Date().toISOString() }, { onConflict: "owner_id" });
  if (error) return "error";
  if (!acc.birth_date)
    await service.from("afriflow_profiles").update({ birth_date: rec.birth_date })
      .eq("user_id", acc.user_id);
  await service.from("afriflow_private_identity_audit").insert(
    { owner_id: acc.user_id, actor_id: actorId, action: auditAction });
  acc.has_identity = true;
  if (!acc.birth_date) acc.birth_date = rec.birth_date;
  return "imported";
}
// Which statuts record currently sits on which account, for the admin
// correction UI. Decryption stays server-side; only the statuts name and
// the account label/email are returned, never a birth date or passport.
async function pairedList(service: ReturnType<typeof createClient>,
  records: { name: string; birth_date: string; passport: string }[],
  accounts: Account[]) {
  const { data: rows } = await service.from("afriflow_private_identity")
    .select("owner_id,passport_ciphertext,passport_iv");
  const byPassport = new Map(records.map(r =>
    [r.passport.trim().toUpperCase(), r.name]));
  const out: { name: string; user_id: string; label: string; email: string }[] = [];
  for (const row of rows || []) {
    let value = "";
    try { value = await open(String(row.owner_id), row); } catch { continue; }
    const name = byPassport.get(value.trim().toUpperCase());
    if (!name) continue; // identity not from these statuts: not listed here
    const acc = accounts.find(a => a.user_id === String(row.owner_id));
    out.push({ name, user_id: String(row.owner_id),
      label: acc?.label || "Compte sans nom", email: acc?.email || "" });
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, "fr"));
}
async function auditOrThrow(service: ReturnType<typeof createClient>,
  ownerId: string, actorId: string, action: string) {
  const { error } = await service.from("afriflow_private_identity_audit")
    .insert({ owner_id: ownerId, actor_id: actorId, action });
  // Fail closed: no audit trail (e.g. migration not applied yet), no change.
  if (error) throw new CodedError("audit_unavailable", 503);
}
async function dropboxToken() {
  const appKey = Deno.env.get("DROPBOX_APP_KEY") || "";
  const refresh = Deno.env.get("DROPBOX_REFRESH_TOKEN") || "";
  if (!appKey || !refresh) throw new CodedError("dropbox_not_configured", 503);
  const params = new URLSearchParams({ grant_type: "refresh_token",
    refresh_token: refresh, client_id: appKey });
  // Only send client_secret when configured (same as afriflow-dropbox-admin):
  // an empty secret makes Dropbox reject the token request.
  const secret = Deno.env.get("DROPBOX_APP_SECRET");
  if (secret) params.set("client_secret", secret);
  const r = await fetch("https://api.dropboxapi.com/oauth2/token", { method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: params });
  const data = await r.json().catch(() => ({}));
  if (!r.ok || !data.access_token) throw new CodedError("dropbox_auth", 502);
  return data.access_token as string;
}
async function statutsRecords() {
  // Same root normalization as afriflow-dropbox-admin: unset or "/" means /AfriFlow.
  const rootRaw = (Deno.env.get("DROPBOX_ROOT") || "").replace(/\/+$/, "");
  const root = rootRaw && rootRaw !== "/" ? rootRaw : "/AfriFlow";
  const token = await dropboxToken();
  const r = await fetch("https://content.dropboxapi.com/2/files/download", { method: "POST",
    headers: { Authorization: "Bearer " + token,
      "Dropbox-API-Arg": JSON.stringify({ path: root + "/Messagerie/SENI Yizoumi/1_Statuts_AFRILOV_1.pdf" }) } });
  if (!r.ok) throw new CodedError("dropbox_download_" + r.status, 502);
  let text: string;
  try {
    const pdf = await getDocumentProxy(new Uint8Array(await r.arrayBuffer()));
    text = (await extractText(pdf, { mergePages: true })).text;
  } catch { throw new CodedError("statuts_parse", 502); }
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
  reqOrigin = req.headers.get("origin") || reqOrigin;
  try { return await handle(req); }
  catch (e) {
    if (e instanceof CodedError) return reply({ error: e.code }, e.status);
    console.error("private-identity failed:", (e as Error)?.name || "error");
    return reply({ error: "server_error" }, 500);
  }
});

async function handle(req: Request) {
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

  if (body.action === "import_statuts" || body.action === "match_statuts") {
    if (!admin) return reply({ error: "forbidden" }, 403);
    const dryRun = body.action === "match_statuts";
    const records = await statutsRecords(); // CodedError codes pass through
    if (!records.length) return reply({ error: "statuts_parse_empty", parsed: 0 }, 502);
    const accounts = await loadAccounts(service);
    let imported = 0, skipped = 0, conflicts = 0, matched = 0;
    const usedOwners = new Set<string>();
    const unmatched: { name: string; reason: string;
      candidates: ReturnType<typeof suggestions> }[] = [];
    for (const rec of records) {
      const words = nameWords(rec.name);
      const scored = accounts.map(acc => ({ acc, tier: matchTier(words, acc) }))
        .filter(x => x.tier > 0);
      const bestTier = scored.length ? Math.min(...scored.map(x => x.tier)) : 0;
      const best = scored.filter(x => x.tier === bestTier);
      if (!best.length || best.length !== 1) {
        skipped++;
        unmatched.push({ name: rec.name,
          reason: best.length > 1 ? "multiple_candidates" : "no_candidate",
          candidates: suggestions(words, accounts) });
        continue;
      }
      const acc = best[0].acc;
      if (usedOwners.has(acc.user_id)) {
        skipped++;
        unmatched.push({ name: rec.name, reason: "multiple_candidates",
          candidates: suggestions(words, accounts) });
        continue;
      }
      usedOwners.add(acc.user_id);
      matched++;
      if (dryRun) continue;
      const result = await importOne(service, user.id, acc, rec, "import");
      if (result === "imported") imported++;
      else if (result === "conflict") {
        conflicts++;
        unmatched.push({ name: rec.name, reason: "conflict",
          candidates: suggestions(words, accounts) });
      } else {
        skipped++;
        unmatched.push({ name: rec.name, reason: result,
          candidates: suggestions(words, accounts) });
      }
    }
    // Admin-only response: unmatched names + account labels/emails so the
    // admin can pair manually. Never birth dates or passport values.
    return reply({ parsed: records.length, imported, skipped, conflicts, matched,
      unmatched, paired: await pairedList(service, records, accounts),
      accounts: accounts.map(a => ({ user_id: a.user_id, label: a.label,
        email: a.email, has_identity: a.has_identity })) });
  }

  if (body.action === "import_statuts_manual") {
    if (!admin) return reply({ error: "forbidden" }, 403);
    // The client only names the statuts record and the chosen account.
    // Birth date and passport are re-read server-side from the statuts,
    // never accepted from the browser.
    const wantedName = normName(body.name);
    const ownerId = typeof body.owner_id === "string" ? body.owner_id : "";
    if (!wantedName || !ownerId) return reply({ error: "manual_pairing" }, 400);
    const records = await statutsRecords();
    const rec = records.find(r => normName(r.name) === wantedName);
    if (!rec) return reply({ error: "record_not_found" }, 404);
    const accounts = await loadAccounts(service);
    const acc = accounts.find(a => a.user_id === ownerId);
    if (!acc) return reply({ error: "account_not_found" }, 404);
    const result = await importOne(service, user.id, acc, rec, "import_manual");
    if (result === "conflict") return reply({ error: "conflict" }, 409);
    if (result !== "imported") return reply({ error: result }, 502);
    return reply({ imported: 1, name: rec.name, account_label: acc.label });
  }
  if (body.action === "repair_statuts_pairing") {
    if (!admin) return reply({ error: "forbidden" }, 403);
    // Correct a wrong account choice: unpair the statuts identity from
    // from_owner_id and, when to_owner_id is given, re-pair it there.
    // The client only names the statuts record and the accounts; values
    // are re-read server-side and never returned.
    const wantedName = normName(body.name);
    const fromId = typeof body.from_owner_id === "string" ? body.from_owner_id : "";
    const toId = typeof body.to_owner_id === "string" && body.to_owner_id
      ? body.to_owner_id : "";
    if (!wantedName || !fromId || toId === fromId)
      return reply({ error: "repair_pairing" }, 400);
    const records = await statutsRecords();
    const rec = records.find(r => normName(r.name) === wantedName);
    if (!rec) return reply({ error: "record_not_found" }, 404);
    const accounts = await loadAccounts(service);
    const from = accounts.find(a => a.user_id === fromId);
    const to = toId ? accounts.find(a => a.user_id === toId) : null;
    if (!from || (toId && !to)) return reply({ error: "account_not_found" }, 404);
    // Only ever remove this record's identity: the stored passport must
    // match the statuts record, otherwise nothing is touched.
    const { data: fromRow } = await service.from("afriflow_private_identity")
      .select("passport_ciphertext,passport_iv").eq("owner_id", fromId).maybeSingle();
    if (!fromRow) return reply({ error: "not_paired_here" }, 409);
    let stored = "";
    try { stored = await open(fromId, fromRow); }
    catch { return reply({ error: "not_paired_here" }, 409); }
    if (stored.trim().toUpperCase() !== rec.passport.trim().toUpperCase())
      return reply({ error: "not_paired_here" }, 409);
    // Pre-check the destination before removing anything.
    let toAlreadyHas = false;
    if (to) {
      if (to.birth_date && to.birth_date !== rec.birth_date)
        return reply({ error: "conflict" }, 409);
      if (to.has_identity) {
        const { data: toRow } = await service.from("afriflow_private_identity")
          .select("passport_ciphertext,passport_iv").eq("owner_id", toId).maybeSingle();
        let existing = "";
        if (toRow) { try { existing = await open(toId, toRow); } catch { /* conflict below */ } }
        if (existing.trim().toUpperCase() !== rec.passport.trim().toUpperCase())
          return reply({ error: "conflict" }, 409);
        toAlreadyHas = true; // duplicate cleanup: just unpair the wrong one
      }
    }
    // Audit first, fail closed if the audit trail cannot be written.
    await auditOrThrow(service, fromId, user.id, "unpair");
    if (to && !toAlreadyHas) await auditOrThrow(service, toId, user.id, "repair");
    const { error: delErr } = await service.from("afriflow_private_identity")
      .delete().eq("owner_id", fromId);
    if (delErr) return reply({ error: "repair_failed" }, 502);
    // Clear the birth date only when it is this record's (the import only
    // ever sets it when empty, so an equal value came from this pairing).
    if (from.birth_date && from.birth_date === rec.birth_date)
      await service.from("afriflow_profiles").update({ birth_date: null })
        .eq("user_id", fromId);
    if (!to) return reply({ unpaired: 1, name: rec.name, from_label: from.label });
    if (toAlreadyHas)
      return reply({ unpaired: 1, repaired: 1, name: rec.name,
        from_label: from.label, account_label: to.label });
    const result = await importOne(service, user.id, to, rec, "import_manual");
    if (result !== "imported")
      return reply({ error: "repair_partial", unpaired: 1, name: rec.name,
        from_label: from.label }, 502);
    return reply({ unpaired: 1, repaired: 1, name: rec.name,
      from_label: from.label, account_label: to.label });
  }
  return reply({ error: "action" }, 400);
}
