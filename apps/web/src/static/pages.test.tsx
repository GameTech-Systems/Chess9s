// S109: the static pages the build writes, so a reader without JavaScript (a search engine, a link
// preview) sees each page's own title, description, canonical address and text.
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HOME_PRESETS, listRulesets } from '../game/rules';
import { canonicalOf, pageOf, titleOf } from '../App';
import { fillTemplate, staticPages, writeStaticPages } from './pages';

const source = (p: string) => readFileSync(new URL(p, import.meta.url), 'utf8');
const TEMPLATE = source('../../index.html');
const pages = staticPages();
const byPath = (path: string) => pages.find((p) => p.path === path)!;
const head = (html: string, re: RegExp) => re.exec(html)?.[1];

describe('the page list', () => {
  it('has the home page, how to play, learn, privacy and the rules page of each preset', () => {
    const paths = pages.map((p) => p.path);
    for (const path of ['/', '/how-to-play', '/learn', '/puzzles', '/privacy'])
      expect(paths).toContain(path);
    for (const id of [...HOME_PRESETS[2], ...HOME_PRESETS[3]])
      expect(paths).toContain(`/rules/${id}`);
  });

  it('has a rules page for every listed ruleset (D84) and for no other', () => {
    const ids = new Set([
      ...HOME_PRESETS[2],
      ...HOME_PRESETS[3],
      ...listRulesets()
        .filter((r) => r.listed)
        .map((r) => r.id),
    ]);
    const rules = pages.filter((p) => p.path.startsWith('/rules/')).map((p) => p.path.slice(7));
    expect(new Set(rules)).toEqual(ids);
  });

  it('is exactly what the sitemap lists', () => {
    const sitemap = source('../../public/sitemap.xml');
    const listed = [...sitemap.matchAll(/<loc>https:\/\/chess9s\.com([^<]*)<\/loc>/g)].map(
      (m) => m[1],
    );
    expect(listed.sort()).toEqual(pages.map((p) => p.path).sort());
  });

  it('gives every page its own file, title, description and canonical address', () => {
    expect(new Set(pages.map((p) => p.file)).size).toBe(pages.length);
    expect(new Set(pages.map((p) => p.title)).size).toBe(pages.length);
    expect(new Set(pages.map((p) => p.description)).size).toBe(pages.length);
    for (const p of pages) {
      expect(p.file).toBe(p.path === '/' ? 'index.html' : `${p.path.slice(1)}.html`);
      expect(p.description.length, p.path).toBeGreaterThan(60);
      expect(p.description.length, p.path).toBeLessThanOrEqual(240);
      // The same title and address the app sets itself once it runs.
      expect(p.canonical).toBe(canonicalOf(p.path));
      const page = pageOf(p.path);
      const rules = p.path.startsWith('/rules/')
        ? listRulesets().find((r) => r.id === p.path.slice(7))!.name
        : undefined;
      expect(p.title).toBe(titleOf(page, rules));
    }
  });
});

describe('fillTemplate', () => {
  it('gives a page its own title, description, canonical address and Open Graph tags', () => {
    const p = byPath('/how-to-play');
    const html = fillTemplate(TEMPLATE, p);
    expect(head(html, /<title>([^<]*)<\/title>/)).toBe(p.title);
    expect(head(html, /<link rel="canonical" href="([^"]*)"/)).toBe(p.canonical);
    expect(head(html, /<meta\s+name="description"\s+content="([^"]*)"/)).toBe(p.description);
    expect(head(html, /<meta property="og:title"\s+content="([^"]*)"/)).toBe(p.title);
    expect(head(html, /<meta\s+property="og:description"\s+content="([^"]*)"/)).toBe(p.description);
    expect(head(html, /<meta property="og:url" content="([^"]*)"/)).toBe(p.canonical);
    expect(head(html, /<meta name="twitter:title"\s+content="([^"]*)"/)).toBe(p.title);
    expect(head(html, /<meta\s+name="twitter:description"\s+content="([^"]*)"/)).toBe(
      p.description,
    );
    // The share image and the app's own script stay.
    expect(html).toContain('content="https://chess9s.com/share.png"');
    expect(html).toContain('<script type="module" src="/src/main.tsx"></script>');
    expect(html).toContain('<div id="root"></div>');
  });

  it('puts the page text in the no-JavaScript block, with the needs-JavaScript line', () => {
    const html = fillTemplate(TEMPLATE, byPath('/how-to-play'));
    const text = /<noscript>([\s\S]*)<\/noscript>/.exec(html)![1]!;
    expect(text).toContain('<h1>Chess Nines</h1>');
    expect(text).toContain('How to play');
    expect(text).toContain('The board');
    expect(text).toMatch(/needs JavaScript/);
    expect(html.match(/<noscript>/g)).toHaveLength(1);
  });

  it('escapes what it puts in an attribute', () => {
    const html = fillTemplate(TEMPLATE, {
      ...byPath('/privacy'),
      description: 'A "quoted" <tag> & more, long enough to be a description of this page.',
    });
    expect(html).toContain('content="A &quot;quoted&quot; &lt;tag&gt; &amp; more');
  });

  it('refuses a template that lost a tag it fills', () => {
    expect(() => fillTemplate(TEMPLATE.replace('<noscript>', '<div>'), pages[0]!)).toThrow();
    expect(() => fillTemplate('<html></html>', pages[0]!)).toThrow();
  });
});

describe('main text', () => {
  const text = (path: string) => {
    const html = fillTemplate(TEMPLATE, byPath(path));
    return /<noscript>([\s\S]*)<\/noscript>/.exec(html)![1]!;
  };

  it('is the real page: the privacy page, and each rules page from its ruleset data', () => {
    expect(text('/privacy')).toContain('no accounts, no analytics and no cookies');
    expect(text('/rules/standard-2p')).toContain('Standard');
    expect(text('/rules/standard-2p')).toContain('Pawn colors and safe zones');
    expect(text('/rules/draft-3p')).toContain('Good Practice');
    // Every setting is in the text, not hidden by a collapsed block.
    expect(text('/rules/standard-2p')).toContain('Every setting');
  });

  it('has no buttons or scripts: a reader without JavaScript cannot use them', () => {
    for (const p of pages) {
      expect(text(p.path), p.path).not.toMatch(/<button|<script/);
    }
  });

  it('on the home page names the games and links the rules pages, how to play and privacy', () => {
    const home = text('/');
    for (const id of [...HOME_PRESETS[2], ...HOME_PRESETS[3]])
      expect(home).toContain(`href="/rules/${id}"`);
    for (const href of ['/how-to-play', '/learn', '/puzzles', '/privacy'])
      expect(home).toContain(`href="${href}"`);
    expect(home).toMatch(/9×9/);
  });

  it('on the learn page lists the lessons', () => {
    expect(text('/learn')).toContain('Open the Coast');
  });
});

describe('structured data', () => {
  const ld = (html: string) =>
    [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) =>
      JSON.parse(m[1]!),
    );

  it('the home page says it is a WebSite and a free VideoGame for 2 to 3 players', () => {
    const [data] = ld(fillTemplate(TEMPLATE, byPath('/')));
    const graph = data['@graph'] as Record<string, unknown>[];
    const site = graph.find((n) => n['@type'] === 'WebSite')!;
    expect(site).toMatchObject({ name: 'Chess Nines', url: 'https://chess9s.com/' });
    const game = graph.find((n) => n['@type'] === 'VideoGame')!;
    expect(game).toMatchObject({
      name: 'Chess Nines',
      url: 'https://chess9s.com/',
      genre: 'Chess variant',
      gamePlatform: 'Web browser',
      numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 2, maxValue: 3 },
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    });
    expect(data['@context']).toBe('https://schema.org');
  });

  it('is on the home page only', () => {
    for (const p of pages.filter((q) => q.path !== '/'))
      expect(fillTemplate(TEMPLATE, p), p.path).not.toContain('application/ld+json');
  });

  it('cannot close its script early', () => {
    const html = fillTemplate(TEMPLATE, byPath('/'));
    const block = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)![1]!;
    expect(block).not.toContain('<');
  });
});

describe('writeStaticPages', () => {
  it('writes a file for each page next to index.html, and the home page over it', () => {
    const dist = mkdtempSync(join(tmpdir(), 'c9-static-'));
    writeFileSync(join(dist, 'index.html'), TEMPLATE);
    const written = writeStaticPages(dist);
    expect(written.sort()).toEqual(pages.map((p) => p.file).sort());
    for (const p of pages) {
      const html = readFileSync(join(dist, p.file), 'utf8');
      expect(head(html, /<title>([^<]*)<\/title>/), p.file).toBe(p.title);
    }
    expect(readFileSync(join(dist, 'index.html'), 'utf8')).toContain('application/ld+json');
  });

  it('fails when dist has no index.html', () => {
    const dist = mkdtempSync(join(tmpdir(), 'c9-static-'));
    mkdirSync(join(dist, 'assets'));
    expect(() => writeStaticPages(dist)).toThrow();
  });
});
