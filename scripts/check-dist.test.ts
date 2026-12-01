// scripts/check-dist.mjs (run by CI after the build): the built pages must run under the strict
// Content-Security-Policy. S109 added a static HTML file per page and a JSON-LD data block.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const HEADERS = `/*
  Content-Security-Policy: default-src 'none'; script-src 'self'; worker-src 'self'

/sw.js
  Cache-Control: no-cache
`;
const PAGE = (extra = '') =>
  `<!doctype html><html><head><title>x</title>${extra}</head><body><script type="module" src="/assets/a.js"></script></body></html>`;

/** A built app with the files check-dist.mjs reads; `pages` are written next to index.html. */
function fakeDist(pages: Record<string, string> = {}, precache = ['/']) {
  const dir = mkdtempSync(join(tmpdir(), 'c9-check-'));
  mkdirSync(join(dir, 'assets'));
  const files: Record<string, string> = {
    'assets/a.js': 'console.log(1)',
    _headers: HEADERS,
    'sw.js': `const PRECACHE = ${JSON.stringify(precache)};`,
    'third-party-licenses.txt': '## react - 1\n## react-dom - 1\n## scheduler - 1\n',
    'index.html': PAGE(),
    ...pages,
  };
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(dir, name, '..'), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  if (!files['sw.js']!.includes('/assets/a.js'))
    writeFileSync(
      join(dir, 'sw.js'),
      `const PRECACHE = ${JSON.stringify([...precache, '/assets/a.js'])};`,
    );
  return dir;
}

const run = (dir: string) => {
  try {
    execFileSync('node', ['scripts/check-dist.mjs', dir], { encoding: 'utf8', stdio: 'pipe' });
    return '';
  } catch (e) {
    return String((e as { stderr?: string }).stderr);
  }
};

const LD = '<script type="application/ld+json">{"@type":"WebSite"}</script>';

describe('check-dist', () => {
  it('passes a build with static pages and a JSON-LD block, all precached', () => {
    const dir = fakeDist(
      { 'index.html': PAGE(LD), 'how-to-play.html': PAGE(), 'rules/standard-2p.html': PAGE() },
      ['/', '/how-to-play', '/rules/standard-2p'],
    );
    expect(run(dir)).toBe('');
  });

  it('fails on an inline script that runs, in index.html or in a static page', () => {
    expect(run(fakeDist({ 'index.html': PAGE('<script>alert(1)</script>') }))).toContain(
      'index.html: inline script',
    );
    expect(
      run(fakeDist({ 'privacy.html': PAGE('<script>alert(1)</script>') }, ['/', '/privacy'])),
    ).toContain('privacy.html: inline script');
  });

  it('fails on an inline style in a static page', () => {
    expect(
      run(fakeDist({ 'privacy.html': PAGE('<style>a{}</style>') }, ['/', '/privacy'])),
    ).toContain('privacy.html: inline style');
  });

  it('fails when a static page is not precached', () => {
    expect(run(fakeDist({ 'how-to-play.html': PAGE() }))).toContain(
      'sw.js: how-to-play.html is not precached as /how-to-play',
    );
  });
});
