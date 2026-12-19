// Pages serves only the exact public paths listed as exclusions in _routes.json.
// Every other request ends here, without looking up repository assets.
export default {
  async fetch() {
    return new Response('Introuvable', {
      status: 404,
      headers: {
        'Content-Type': 'text/plain; charset=utf-8',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'"
      }
    });
  }
};
