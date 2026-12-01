// Fail if the built web app could not run under the strict Content-Security-Policy in
// apps/web/public/_headers (no runtime code generation, no inline script, headers under the limit),
// or would ship bundled packages without their license notices.
// Usage: node scripts/check-dist.mjs [dist-dir]   (run after `pnpm build`)
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const dist = process.argv[2] ?? 'apps/web/dist';
const problems = [];

const jsFiles = readdirSync(join(dist, 'assets')).filter((n) => n.endsWith('.js'));
for (const name of jsFiles) {
  const code = readFileSync(join(dist, 'assets', name), 'utf8');
  if (/new Function\(|\beval\(/.test(code))
    problems.push(`assets/${name}: builds code at runtime (new Function or eval)`);
}

// Every page the build writes (index.html and the static pages of S109, such as how-to-play.html
// and rules/standard-2p.html) must run under the policy. A JSON-LD block is data the browser never
// runs, so the policy does not touch it; any other inline script does not run, and is a mistake.
const pageFiles = (dir = dist) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? e.name === 'assets' || e.name === '.well-known'
        ? []
        : pageFiles(join(dir, e.name)).map((f) => join(e.name, f))
      : e.name.endsWith('.html')
        ? [e.name]
        : [],
  );
const pages = pageFiles();
if (!pages.includes('index.html')) problems.push('index.html: missing');
for (const page of pages) {
  const html = readFileSync(join(dist, page), 'utf8');
  const inline = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>/g)].filter(
    (m) => !/\btype="application\/ld\+json"/.test(m[1]),
  );
  if (inline.length > 0) problems.push(`${page}: inline script`);
  if (/<style[\s>]/.test(html) || /\sstyle="/.test(html)) problems.push(`${page}: inline style`);
}

const headers = readFileSync(join(dist, '_headers'), 'utf8');
const rules = headers.split('\n').filter((l) => /^\S/.test(l) && !l.startsWith('#')).length;
if (rules > 100) problems.push(`_headers: ${rules} rules, the limit is 100`);
const csp = /Content-Security-Policy:\s*(.*)/.exec(headers)?.[1] ?? '';
if (/unsafe-(eval|inline)/.test(csp))
  problems.push('_headers: CSP allows unsafe-eval or unsafe-inline');
if (!/worker-src 'self'/.test(csp)) problems.push("_headers: CSP lacks worker-src 'self'");

// Offline play (decision 0025): sw.js is a plain script that precaches the shell and every file
// in assets/, and it is checked on every visit.
let sw = '';
try {
  sw = readFileSync(join(dist, 'sw.js'), 'utf8');
} catch {
  problems.push('sw.js: missing (the offline plugin in apps/web/vite.config.ts)');
}
if (sw) {
  if (/^\s*(import|export)\s/m.test(sw)) problems.push('sw.js: not a plain script');
  const list = JSON.parse(/const PRECACHE = (\[[^\]]*\]);/.exec(sw)?.[1] ?? '[]');
  if (!list.includes('/')) problems.push('sw.js: the shell (/) is not precached');
  for (const name of readdirSync(join(dist, 'assets')))
    if (!list.includes(`/assets/${name}`)) problems.push(`sw.js: assets/${name} is not precached`);
  // Each static page opens offline as itself: how-to-play.html is /how-to-play (S109).
  for (const page of pages.filter((f) => f !== 'index.html'))
    if (!list.includes(`/${page.slice(0, -5)}`))
      problems.push(`sw.js: ${page} is not precached as /${page.slice(0, -5)}`);
}
if (!/^\/sw\.js\n\s+Cache-Control: no-cache$/m.test(headers))
  problems.push('_headers: /sw.js lacks Cache-Control: no-cache');

// The bundles carry no license comments, so the notices of every bundled package must ship in
// this file (Vite's build.license), and React's must be among them.
const licensesFile = join(dist, 'third-party-licenses.txt');
let licenses = '';
try {
  licenses = readFileSync(licensesFile, 'utf8');
} catch {
  problems.push('third-party-licenses.txt: missing (vite build.license)');
}
for (const pkg of ['react', 'react-dom', 'scheduler']) {
  if (licenses && !new RegExp(`^## ${pkg} - `, 'm').test(licenses))
    problems.push(`third-party-licenses.txt: no notice for ${pkg}`);
}

if (problems.length > 0) {
  for (const p of problems) console.error(`FAIL ${p}`);
  process.exit(1);
}
console.log(`ok   ${jsFiles.length} scripts, ${rules} header rules`);
