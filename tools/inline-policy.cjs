const fs = require('node:fs');
const { createHash } = require('node:crypto');
function refresh(html, file) {
  const clean = html.replace(/<meta id="af-inline-policy"[^>]+>\n?/, '');
  const hashes = [...clean.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)]
    .filter(([,attrs]) => !/\bsrc\s*=/i.test(attrs))
    .map(([,attrs,body]) => "'sha256-" + createHash('sha256').update(body.replace(/\r\n?/g,'\n')).digest('base64') + "'");
  // The main app already uses WebAssembly for local photo processing.
  // Keep the existing narrowly scoped exception only on that page.
  const wasm = file === 'index.html' ? " 'wasm-unsafe-eval'" : '';
  const policy = "script-src 'self'" + wasm + " https://cdn.jsdelivr.net https://challenges.cloudflare.com " +
    [...new Set(hashes)].join(' ') + "; script-src-attr 'none'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'";
  const tag = '<meta id="af-inline-policy" http-equiv="Content-Security-Policy" content="' + policy + '">\n';
  return clean.replace('<meta charset="utf-8">', m => m + tag);
}
if (require.main === module) {
  for (const file of ['index.html','verify-certificate.html','avatar-3d/index.html']) {
    const source = fs.readFileSync(file,'utf8');
    const output = refresh(source, file);
    if (!output.includes('id="af-inline-policy"')) throw new Error('Charset marker missing in '+file);
    if (process.argv.includes('--write')) fs.writeFileSync(file,output);
    else if (output !== source) throw new Error('Review inline scripts and run node tools/inline-policy.cjs --write for '+file);
  }
}

module.exports = { refresh };
