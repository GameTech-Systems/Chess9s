// Static pages (S109). The app is one index.html that draws every page in the browser, so a reader
// without JavaScript (a search engine's first pass, a link preview, a text browser) would see only
// the home page's tags. At build time this writes a copy of index.html for each public page, with
// that page's own title, description, canonical address, Open Graph tags and text. The copy still
// starts the app as before; the text sits in the no-JavaScript block, and the app replaces the
// page as it does now. No board is drawn here.
//
// The text is the real page: the same components the app shows, drawn once with
// `renderToStaticMarkup`, so it can never drift from the app. Rules pages come from the ruleset
// data. Which rulesets get a page is decision D84: the presets the home page offers and any
// ruleset whose data is marked `listed`.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import type { ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { canonicalOf, pageOf, SITE_TITLE, titleOf } from '../App';
import { HowToPlay, HOW_TO_PRESETS } from '../HowToPlay';
import { Privacy } from '../Privacy';
import { RulesPage } from '../RulesPage';
import { HOME_PRESETS, listRulesets, type RulesetInfo } from '../game/rules';
import { LESSONS } from '../learn/lessons';
import { PUZZLES } from '../learn/puzzles';
import { LEARN_PATH, PUZZLES_PATH, rulesPath } from '../links';

const ORIGIN = 'https://chess9s.com';

/** One public page, as the build writes it. */
export interface StaticPage {
  /** The URL path: `/`, `/how-to-play`, `/rules/standard-2p`. */
  path: string;
  /** Where the build writes it, relative to dist: `/` is index.html, the rest are `<path>.html`. */
  file: string;
  title: string;
  description: string;
  canonical: string;
  /** The page's text as HTML, for the no-JavaScript block. */
  main: string;
  /** JSON-LD for the page (the home page only). */
  structuredData?: unknown;
}

/** The home page's description (the one index.html has carried since S94). */
const HOME_DESCRIPTION =
  'Chess Nines: a 9×9 chess variant with custom pieces and special squares. Play against the computer or a friend in your browser. No account needed.';
const HOW_DESCRIPTION =
  'How to play Chess Nines, a 9×9 chess variant: the board with its Coast and void, the five new pieces, the special squares, the Dragon game for three, and the rulesets to start with.';
const PRIVACY_DESCRIPTION =
  'Chess Nines has no accounts, no analytics and no cookies. What the app keeps in your browser, and what an online room sends and stores.';
const LEARN_DESCRIPTION = `Learn Chess Nines by playing: ${LESSONS.length} short lessons on the board, the Coast, the Dragon Head, the Sun and Moon, the Queen and the void, the safe square, and check, then a game. About 3 minutes.`;
const PUZZLES_DESCRIPTION = `${PUZZLES.length} checkmate-in-two puzzles for Chess Nines, a 9×9 chess variant, played on the board with the Dragon Head, the Sun and the Queen.`;

/** The text up to its first full stop, cut at a word if it is still long. */
function firstSentence(text: string, max = 170): string {
  const first = text.split(/(?<=[.!?])\s/)[0] ?? text;
  if (first.length <= max) return first;
  const cut = first
    .slice(0, max)
    .replace(/\s+\S*$/, '')
    .replace(/[,:;]$/, '');
  return `${cut}…`;
}

/** The rulesets that get a rules page: the home page's presets, then the `listed` ones (D84). */
export function publicRulesets(): RulesetInfo[] {
  const all = listRulesets();
  const presets = [...HOME_PRESETS[2], ...HOME_PRESETS[3]];
  return [
    ...presets.map((id) => all.find((r) => r.id === id)).filter((r): r is RulesetInfo => !!r),
    ...all.filter((r) => r.listed && !presets.includes(r.id)),
  ];
}

/**
 * A component drawn as static HTML, without its buttons: they do nothing without JavaScript (the
 * how-to-play page's "Choose a game" and "Build a custom ruleset"), and the app draws them again
 * once it starts.
 */
const html = (node: ReactElement) =>
  renderToStaticMarkup(node)
    .replace(/<button\b[^>]*>[\s\S]*?<\/button>/g, '')
    .replace(/<p class="how-actions">\s*<\/p>/g, '');

function homeMain(): string {
  const rulesets = publicRulesets();
  const line = (r: RulesetInfo) =>
    `<li><a href="${rulesPath(r.id)}">${esc(r.name)}</a> (${r.players} players): ${esc(
      HOW_TO_PRESETS[r.id] ?? firstSentence(r.description, 300),
    )}</li>`;
  const presets = rulesets.filter((r) => [...HOME_PRESETS[2], ...HOME_PRESETS[3]].includes(r.id));
  const more = rulesets.filter((r) => !presets.includes(r));
  return [
    '<article>',
    '<h2>A chess variant on a 9×9 board</h2>',
    '<p>Chess Nines is chess on a 9×9 board, with five extra pieces and a few special squares. You win the way you do in chess: checkmate the other King. Play against the computer, a friend on the same screen, or a friend online by room code, with no account needed. There is a mode for three players, with a Dragon.</p>',
    '<h3>Games to play</h3>',
    `<ul>${presets.map(line).join('')}</ul>`,
    more.length > 0 ? `<h3>More variants to try</h3><ul>${more.map(line).join('')}</ul>` : '',
    '<h3>Learn</h3>',
    `<ul><li><a href="/how-to-play">How to play</a>: the board, the pieces and the special squares.</li><li><a href="${LEARN_PATH}">Learn by playing</a>: ${LESSONS.length} short lessons, about 3 minutes.</li><li><a href="${PUZZLES_PATH}">Checkmate puzzles</a>: ${PUZZLES.length} positions, checkmate in two.</li><li><a href="/privacy">Privacy</a>: no accounts, no analytics, no cookies.</li></ul>`,
    '</article>',
  ].join('');
}

function learnMain(): string {
  return [
    '<article>',
    '<h2>Learn by playing</h2>',
    `<p>${LESSONS.length} short lessons on Standard, the default 2-player game, each played on a real board with the real rules. About 3 minutes in all, then a game.</p>`,
    `<ol>${LESSONS.map((l) => `<li><strong>${esc(l.title)}</strong>: ${esc(l.text)}</li>`).join('')}</ol>`,
    '</article>',
  ].join('');
}

function puzzlesMain(): string {
  return [
    '<article>',
    '<h2>Checkmate puzzles</h2>',
    '<p>Light moves first and checkmates on the second move, whatever dark answers. Each puzzle is played on a real board under the Standard rules.</p>',
    `<ol>${PUZZLES.map((p) => `<li>${esc(p.title)}</li>`).join('')}</ol>`,
    '</article>',
  ].join('');
}

/** The public pages, home first. */
export function staticPages(): StaticPage[] {
  const page = (
    path: string,
    description: string,
    main: string,
    rulesName?: string,
  ): StaticPage => ({
    path,
    file: path === '/' ? 'index.html' : `${path.slice(1)}.html`,
    title: titleOf(pageOf(path), rulesName),
    description,
    canonical: canonicalOf(path),
    main,
  });
  return [
    {
      ...page('/', HOME_DESCRIPTION, homeMain()),
      title: SITE_TITLE,
      structuredData: structuredData(HOME_DESCRIPTION),
    },
    page('/how-to-play', HOW_DESCRIPTION, html(<HowToPlay />)),
    page(LEARN_PATH, LEARN_DESCRIPTION, learnMain()),
    page(PUZZLES_PATH, PUZZLES_DESCRIPTION, puzzlesMain()),
    page('/privacy', PRIVACY_DESCRIPTION, html(<Privacy />)),
    ...publicRulesets().map((r) =>
      page(
        rulesPath(r.id),
        `${r.name} rules for Chess Nines, a 9×9 chess variant. ${firstSentence(r.description)}`,
        html(<RulesPage id={r.id} />),
        r.name,
      ),
    ),
  ];
}

/** WebSite and VideoGame, for the home page (S109). */
function structuredData(description: string) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        name: 'Chess Nines',
        url: `${ORIGIN}/`,
        inLanguage: 'en',
      },
      {
        '@type': 'VideoGame',
        name: 'Chess Nines',
        url: `${ORIGIN}/`,
        description,
        genre: 'Chess variant',
        numberOfPlayers: { '@type': 'QuantitativeValue', minValue: 2, maxValue: 3 },
        gamePlatform: 'Web browser',
        inLanguage: 'en',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
      },
    ],
  };
}

const ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
};
const esc = (text: string): string => text.replace(/[&<>"]/g, (c) => ESCAPES[c]!);

/** Replace the one match of `re` in `html`, or fail: the template lost a tag this fills. */
function swap(source: string, re: RegExp, replacement: string): string {
  if (!re.test(source)) throw new Error(`static pages: index.html has no ${re.source}`);
  return source.replace(re, () => replacement);
}

const NEEDS_JS =
  '<p>The board runs as a web app, so it needs JavaScript. Turn JavaScript on in your browser and reload this page to play.</p>';

/**
 * `index.html` made into `page`: its tags and text, the home page's structured data when it has
 * one, and the same app script. Idempotent, so it can be run on a file it already wrote.
 */
export function fillTemplate(template: string, page: StaticPage): string {
  const meta = (attr: 'name' | 'property', key: string, value: string) =>
    swap(
      out,
      new RegExp(`<meta\\s+${attr}="${key}"\\s+content="[^"]*"\\s*/>`),
      `<meta ${attr}="${key}" content="${esc(value)}" />`,
    );
  let out = template;
  out = swap(out, /<title>[^<]*<\/title>/, `<title>${esc(page.title)}</title>`);
  out = swap(
    out,
    /<link rel="canonical" href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${esc(page.canonical)}" />`,
  );
  out = meta('name', 'description', page.description);
  out = meta('property', 'og:title', page.title);
  out = meta('property', 'og:description', page.description);
  out = meta('property', 'og:url', page.canonical);
  out = meta('name', 'twitter:title', page.title);
  out = meta('name', 'twitter:description', page.description);
  out = swap(
    out,
    /<noscript>[\s\S]*?<\/noscript>/,
    `<noscript><main><h1>Chess Nines</h1>${page.main}${NEEDS_JS}</main></noscript>`,
  );
  out = out.replace(/\n?\s*<script type="application\/ld\+json">[\s\S]*?<\/script>/g, '');
  if (page.structuredData !== undefined) {
    // `<` as \u003c, so nothing in the data can close the script early.
    const json = JSON.stringify(page.structuredData).replace(/</g, '\\u003c');
    out = swap(out, /<\/head>/, `<script type="application/ld+json">${json}</script>\n  </head>`);
  }
  return out;
}

/**
 * After `vite build`: writes each page's file into `dist` (the home page over index.html) from
 * the built index.html, and returns the files written, relative to dist.
 */
export function writeStaticPages(dist: string): string[] {
  const template = readFileSync(join(dist, 'index.html'), 'utf8');
  const pages = staticPages();
  for (const page of pages) {
    const file = join(dist, page.file);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, fillTemplate(template, page));
  }
  return pages.map((p) => p.file);
}
