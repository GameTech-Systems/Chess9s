// scripts/check-bindings.mjs (D103, S110): the deploy build and CI fail when a rate-limit binding
// is missing from wrangler.jsonc, at the top level or in any environment or preview. At runtime
// `within()` still lets a request through when a limiter is absent; this is what keeps that from
// reaching production unnoticed.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const NAMES = ['ROOM_LIMIT', 'SOCKET_LIMIT', 'INFO_LIMIT'];
const limits = (names = NAMES) =>
  names
    .map((n) => `{ "name": "${n}", "namespace_id": "1", "simple": { "limit": 1, "period": 60 } },`)
    .join('\n');

/** Runs the check on a config written to a temporary file; returns its exit code and output. */
function check(config: string) {
  const file = join(mkdtempSync(join(tmpdir(), 'c9-bind-')), 'wrangler.jsonc');
  writeFileSync(file, config);
  try {
    const out = execFileSync('node', ['scripts/check-bindings.mjs', file], { encoding: 'utf8' });
    return { code: 0, out };
  } catch (e) {
    const err = e as { status: number; stderr: string; stdout: string };
    return { code: err.status, out: err.stderr + err.stdout };
  }
}

describe('check-bindings', () => {
  it('passes a config that has every limit at the top level and in previews', () => {
    const r = check(
      `// comment, with "quotes" and a // slash\n{ "ratelimits": [${limits()}], "previews": { "ratelimits": [${limits()}], }, }`,
    );
    expect(r.code).toBe(0);
  });

  it.each(NAMES)('fails when %s is missing at the top level', (gone) => {
    const r = check(
      `{ "ratelimits": [${limits(NAMES.filter((n) => n !== gone))}], "previews": { "ratelimits": [${limits()}] } }`,
    );
    expect(r.code).not.toBe(0);
    expect(r.out).toContain(gone);
    expect(r.out).toContain('top level');
  });

  it('fails when a preview or an environment lacks a limit, or has no block at all', () => {
    const top = `"ratelimits": [${limits()}]`;
    expect(
      check(`{ ${top}, "previews": { "ratelimits": [${limits(['ROOM_LIMIT'])}] } }`).code,
    ).not.toBe(0);
    const env = check(`{ ${top}, "env": { "staging": { "name": "x" } } }`);
    expect(env.code).not.toBe(0);
    expect(env.out).toContain('env.staging');
    expect(check(`{ ${top} }`).out).toContain('previews');
  });

  it("the repository's wrangler.jsonc passes, and `pnpm build` runs the check first", () => {
    expect(execFileSync('node', ['scripts/check-bindings.mjs'], { encoding: 'utf8' })).toContain(
      'ok',
    );
    const build = (
      JSON.parse(readFileSync('package.json', 'utf8')) as { scripts: { build: string } }
    ).scripts.build;
    expect(build.startsWith('node scripts/check-bindings.mjs')).toBe(true);
  });

  it('the CI workflow runs the build, which runs the check', () => {
    expect(readFileSync('.github/workflows/ci.yml', 'utf8')).toMatch(/- run: pnpm build/);
  });
});
