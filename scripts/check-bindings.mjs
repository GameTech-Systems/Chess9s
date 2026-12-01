// Fail if a rate-limit binding is missing from wrangler.jsonc (D103, S110). The Worker lets a
// request through when its limiter is absent (`within()` in apps/worker/src/index.ts), so a lost
// binding would switch a limit off without a sign. This runs first in `pnpm build`, which CI and
// the Workers Builds deploy run, and every environment and preview must repeat the limits:
// bindings are not inherited.
// Usage: node scripts/check-bindings.mjs [wrangler.jsonc]
import { readFileSync } from 'node:fs';

const REQUIRED = ['ROOM_LIMIT', 'SOCKET_LIMIT', 'INFO_LIMIT'];

/** JSON with comments and trailing commas (what wrangler reads), parsed; strings are respected. */
function parseJsonc(text) {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      let j = i + 1;
      while (text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
      out += text.slice(i, j + 1);
      i = j;
    } else if (c === '/' && text[i + 1] === '/') {
      while (i < text.length && text[i] !== '\n') i++;
      out += '\n';
    } else if (c === '/' && text[i + 1] === '*') {
      i = text.indexOf('*/', i + 2) + 1;
    } else out += c;
  }
  return JSON.parse(out.replace(/,(\s*[}\]])/g, '$1'));
}

const file = process.argv[2] ?? 'wrangler.jsonc';
const config = parseJsonc(readFileSync(file, 'utf8'));

// The top level, then every named environment and the previews block.
const scopes = [
  ['top level', config],
  ...Object.entries(config.env ?? {}).map(([name, c]) => [`env.${name}`, c]),
  ['previews', config.previews ?? {}],
];
const problems = [];
for (const [scope, c] of scopes) {
  const names = new Set((c.ratelimits ?? []).map((r) => r.name));
  for (const need of REQUIRED)
    if (!names.has(need)) problems.push(`${file}: ${scope} has no ${need} rate-limit binding`);
}
if (problems.length > 0) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`check-bindings: ok (${scopes.map(([s]) => s).join(', ')})`);
