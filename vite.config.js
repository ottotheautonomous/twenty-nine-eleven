import { createHash } from 'node:crypto';
import { defineConfig } from 'vite';

// Security headers GitHub Pages cannot send, as meta tags in the BUILT page only (the dev server injects inline styles a CSP would
// block). The inline script's hash is computed from the page itself, and the contact endpoint's origin comes from the same setting
// the form uses, so neither can drift. frame-ancestors cannot be set from a meta tag: src/main.js refuses to run framed.
function securityHeaders() {
  let contact = '', turnstile = '';
  return {
    name: 'security-headers',
    apply: 'build',
    configResolved({ env }) {   // the same resolved settings the bundle is built with
      contact = new URL(env.VITE_CONTACT_ENDPOINT || 'https://twenty-nine-eleven-contact.twentynineeleven.workers.dev/api/contact').origin;
      turnstile = env.VITE_TURNSTILE_SITE_KEY ? ' https://challenges.cloudflare.com' : '';   // Cloudflare's bot check: its script and frame, only when configured
    },
    transformIndexHtml(html) {
      const hashes = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)]
        .map(([, body]) => `'sha256-${createHash('sha256').update(body).digest('base64')}'`);
      const csp = [
        "default-src 'none'",
        `script-src 'self' ${hashes.join(' ')}${turnstile}`,
        "style-src 'self'",
        "img-src 'self' data:",
        "font-src 'self'",
        `connect-src 'self' ${contact}`,
        `form-action ${contact}`,
        "base-uri 'none'",
        "object-src 'none'",
        ...(turnstile ? [`frame-src${turnstile}`] : []),
        "manifest-src 'self'",
      ].join('; ');
      return html.replace('<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n  <meta http-equiv="Content-Security-Policy" content="${csp}" />\n  <meta name="referrer" content="strict-origin-when-cross-origin" />`);
    },
  };
}

// GLSL ships tight: no comments, no indentation, no spaces the grammar does not need, and float literals without their redundant
// zeros (1.0 -> 1., 0.5 -> .5). Line structure is kept, so a compile error's line number still points at the source line;
// preprocessor lines are kept as written. open: [head, tail], whether the text continues into a template literal's ${} on that side
// (its edge whitespace is kept there).
const isWord = (c) => /[\w.]/.test(c), isOp = (c) => /[-+*/<>=!&|^%]/.test(c);
function tightGLSL(src, open = [false, false]) {
  const lines = src.replace(/\/\/[^\n]*/g, '').split('\n');
  return lines.map((line, i) => {
    if (/^\s*#/.test(line)) return line.trim();
    const head = i === 0 && open[0], tail = i === lines.length - 1 && open[1];
    const t = line.replace(/[ \t]+/g, ' ').replace(/(?<![\w.])0\.(\d)/g, '.$1').replace(/(\d)\.0(?![\w.])/g, '$1.');
    let out = '';
    for (let k = 0; k < t.length; k++) {
      if (t[k] !== ' ') { out += t[k]; continue; }
      const a = k ? t[k - 1] : null, b = k + 1 < t.length ? t[k + 1] : null;
      if ((a === null && head) || (b === null && tail) || (a && b && ((isWord(a) && isWord(b)) || (isOp(a) && isOp(b))))) out += ' ';
    }
    return out;
  }).join('\n');
}
function glslWithoutComments() {
  return {
    name: 'glsl-without-comments',
    enforce: 'post',
    transform(code, id) {
      if (!/\.glsl\?raw$/.test(id)) return null;
      const m = /^export default ("(?:[^"\\]|\\.)*");?\s*$/s.exec(code);
      if (!m) return null;
      return { code: `export default ${JSON.stringify(tightGLSL(JSON.parse(m[1])))};`, map: null };
    },
  };
}

// The GLSL kept in the scene's JS template literals ships tight too (tightGLSL): only the static parts (quasis) of every template literal
// holding a shader, found through the parser, so `${}` expressions and nested literals are never touched.
function glslLiteralsWithoutComments() {
  return {
    name: 'glsl-literals-without-comments',
    apply: 'build',
    transform(code, id) {
      if (!/[\\/]src[\\/]scene[\\/][^\\/]+\.js$/.test(id) || !code.includes('void main')) return null;
      const cuts = [];
      (function walk(n) {
        if (!n || typeof n !== 'object') return;
        if (Array.isArray(n)) { n.forEach(walk); return; }
        if (n.type === 'TemplateLiteral' && n.quasis.some((q) => /void main|uniform |vec[234]\(/.test(q.value.raw))) {
          n.quasis.forEach((q, i) => { if (code.slice(q.start, q.end) === q.value.raw) cuts.push(Object.assign(q, { open: [i > 0, i < n.quasis.length - 1] })); });
        }
        for (const k in n) if (k !== 'type' && n[k] && typeof n[k] === 'object') walk(n[k]);
      })(this.parse(code));
      if (!cuts.length) return null;
      let out = code;
      for (const q of cuts.sort((a, b) => b.start - a.start)) out = out.slice(0, q.start) + tightGLSL(q.value.raw, q.open) + out.slice(q.end);
      return { code: out, map: null };
    },
  };
}

export default defineConfig({
  base: './',
  define: { 'import.meta.env.FIELD_MANUAL_URL': JSON.stringify(new URL(process.env.FIELD_MANUAL_URL || 'https://ottotheautonomous.github.io/apple-security-guides/').href) },
  build: { target: 'es2022', modulePreload: { polyfill: false } },   // one chunk and no modulepreload links: the polyfill had nothing to do (-260 B gzip)
  plugins: [securityHeaders(), glslWithoutComments(), glslLiteralsWithoutComments()],
});
