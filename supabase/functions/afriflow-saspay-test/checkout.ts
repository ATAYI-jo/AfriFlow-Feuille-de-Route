const ENDPOINT = "https://sandbox-api.saspay.me/api/v1/checkout-sessions/";
const ORIGIN = "https://afriflow.pages.dev";
const AMOUNT = 5000;

export function createTestHandler(deps: {
  auth: (token: string) => Promise<{ status: number; id?: string }>;
  key: () => string | undefined;
  fetcher?: typeof fetch;
}) {
  const recent = new Map<string, number>();
  const send = deps.fetcher ?? fetch;
  return async (req: Request): Promise<Response> => {
    const origin = req.headers.get("origin");
    const headers: Record<string, string> = {
      "Cache-Control": "no-store",
      "Content-Type": "application/json",
      "Vary": "Origin",
      "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
      "Access-Control-Allow-Methods": "OPTIONS, POST",
    };
    if (origin === ORIGIN) headers["Access-Control-Allow-Origin"] = ORIGIN;
    const out = (status: number, body: unknown) =>
      new Response(JSON.stringify(body), { status, headers });
    if (origin && origin !== ORIGIN) return out(403, { code: "origin" });
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
    if (req.method !== "POST") return out(405, { code: "method" });
    const token = req.headers.get("authorization")?.match(/^Bearer\s+([^\s]+)$/i)?.[1];
    if (!token) return out(401, { code: "session" });
    let access;
    try { access = await deps.auth(token); }
    catch { return out(503, { code: "auth_unavailable" }); }
    if (access.status !== 200 || !access.id) {
      return out(access.status === 401 ? 401 : 403, { code: "access" });
    }

    // Not a customer order: no cart payload, real identity, shipping address,
    // phone number, or browser-supplied amount enters the test request.
    const key = deps.key()?.trim();
    if (!key || !/^sk_test_[A-Za-z0-9_-]+$/.test(key)) return out(503, { code: "test_key_required" });
    const now = Date.now();
    for (const [id, at] of recent) if (now - at >= 10000) recent.delete(id);
    if (recent.has(access.id)) return out(429, { code: "wait" });
    recent.set(access.id, now);
    try {
      const response = await send(ENDPOINT, {
        method: "POST", redirect: "error", signal: AbortSignal.timeout(10_000),
        headers: { Authorization: "Bearer " + key, "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: AMOUNT.toFixed(2), currency: "XOF", country: "BF",
          description: "AfriFlow - commande fictive, aucun encaissement",
          customer_email: "afriflow-test@example.com", customer_name: "Client Test AfriFlow",
        }),
      });
      if (response.status !== 201) return out(502, { code: "sandbox_unavailable" });
      const value = await response.json();
      const url = new URL(value.checkout_url);
      if (
        url.origin !== "https://sandbox-checkout.saspay.me" || url.username || url.password ||
        url.search || url.hash || !/^\/checkout\/[A-Za-z0-9_=-]+\/?$/.test(url.pathname) ||
        value.status !== "PENDING" || value.currency !== "XOF" || Number(value.amount) !== AMOUNT
      ) return out(502, { code: "unexpected_checkout" });
      return out(200, { mode: "sandbox", amount: AMOUNT, currency: "XOF", checkoutUrl: url.href });
    } catch { return out(502, { code: "sandbox_unavailable" }); }
  };
}
