// Browser check of "Learn by playing" (S106), run after `pnpm build`. Serves the built app from a
// small server here, opens Chromium at desktop and Pixel 7 width and, online and then offline
// (context.setOffline, after one visit has kept the app):
//   opens the lessons from the home page offer, and from the Quick Start Guide in a game;
//   plays every lesson by clicking (the marked squares are the engine's, so a click on a marked
//     square plays it); a wrong tap gets a hint and plays nothing; the last lesson is checkmate;
//   plays one lesson with the keyboard alone (the board is one tab stop, the arrow keys move
//     between squares as drawn, Enter picks and plays), and checks the arrows and axe (S108);
//   reloads and resumes at the first lesson not done; skips a lesson and comes back to it;
//   starts a game of Standard from the end of the lessons;
//   and checks there is no sideways scroll and no error on the page.
// Needs Playwright with Chromium (not a dependency of this repo):
//   pnpm build && node apps/web/scripts/e2e-learn.mjs      (SHOTS=<directory> saves screenshots)
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkArrows, checkAxe } from './lib/a11y.mjs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const root = fileURLToPath(new URL('../../../', import.meta.url));
const dist = join(root, 'apps/web/dist');
const PORT = Number(process.env.E2E_PORT ?? 4176);
const BASE = `http://127.0.0.1:${PORT}`;
const TIMEOUT = 20_000;

if (!existsSync(join(dist, 'sw.js'))) {
  console.error('Build the app first (pnpm build).');
  process.exit(1);
}

// The move each lesson asks for, as lessons.ts has it (learn/lessons.test.ts checks those against
// the engine; here the page is played by clicking them).
const LESSONS = [
  { title: 'The board', from: 'e2', to: 'e4' },
  { title: 'Open the Coast', from: 'a5', to: 'e5' },
  { title: 'The Dragon Head', from: 'a1', to: 'c3', slowOne: 'b2' },
  { title: 'The Sun and the Moon', from: 'a2', to: 'a4' },
  { title: 'The Queen and the void', from: 'e4', to: 'e7' },
  { title: 'The safe square', from: 'd5', to: 'd6' },
  { title: 'Check and checkmate', from: 'e8', to: 'e9' },
];

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
  '.xml': 'application/xml',
};
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, BASE).pathname);
  if (path.startsWith('/api/')) {
    res.writeHead(503, { 'Content-Type': 'application/json' });
    return res.end('{"error":"no rooms in this check"}');
  }
  let file = join(dist, normalize(path));
  if (!file.startsWith(dist) || !existsSync(file) || path.endsWith('/'))
    file = join(dist, 'index.html');
  res.writeHead(200, {
    'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': path.startsWith('/assets/')
      ? 'public, max-age=31536000, immutable'
      : 'no-cache',
  });
  res.end(readFileSync(file));
});

const check = (ok, what) => {
  if (!ok) throw new Error(what);
  console.log(`ok   ${what}`);
};
const shot = (page, name) =>
  process.env.SHOTS
    ? page.screenshot({ path: join(process.env.SHOTS, `${name}.png`), fullPage: true })
    : undefined;

async function noSidewaysScroll(page, what) {
  const { scroll, width } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    width: document.documentElement.clientWidth,
  }));
  check(scroll <= width, `${what}: no sideways scroll (${scroll} <= ${width})`);
}

async function kept(page) {
  await page.waitForFunction(() => navigator.serviceWorker?.controller != null, null, {
    timeout: TIMEOUT,
  });
}

async function open(browser, options, label) {
  const context = await browser.newContext(options);
  const errors = [];
  context.on('weberror', (e) => errors.push(`${label}: ${e.error().message}`));
  context.on('console', (m) => {
    if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(m.text()))
      errors.push(`${label}: ${m.text()}`);
  });
  const page = await context.newPage();
  return { context, page, errors };
}

const status = (page) => page.locator('.lesson-card .status');

async function atLesson(page, n, label) {
  await page
    .locator(`[data-lesson-count]`, { hasText: `Lesson ${n} of 7` })
    .waitFor({ timeout: TIMEOUT });
  const lesson = LESSONS[n - 1];
  check(
    (await page.locator('#lesson-title').innerText()) === lesson.title,
    `${label}: lesson ${n} is "${lesson.title}"`,
  );
}

/** Plays lesson n by clicking, after a wrong tap or two that must play nothing. */
async function play(page, n, label, slug) {
  const { from, to, slowOne } = LESSONS[n - 1];
  await atLesson(page, n, label);
  const onlyPiece = await page.locator('svg.board [data-hit][tabindex="0"]').count();
  check(onlyPiece === 1, `${label}: lesson ${n}: only the lesson's piece is a tab stop`);
  // An empty square and another piece first: a hint, nothing played.
  await page.locator('[data-hit="h7"]').click();
  check(
    (await status(page).getAttribute('data-note')) === 'piece',
    `${label}: lesson ${n}: a tap on another square says which piece to start with`,
  );
  await page.locator(`[data-hit="${from}"]`).click();
  check(
    (await page.locator('svg.board [data-target]').count()) > 0,
    `${label}: lesson ${n}: the piece's legal moves are marked`,
  );
  await page.locator('[data-hit="h7"]').click();
  check(
    (await status(page).getAttribute('data-note')) === 'square',
    `${label}: lesson ${n}: a square that is not marked gets a hint and plays nothing`,
  );
  if (slowOne) {
    await page.locator(`[data-hit="${slowOne}"]`).click();
    check(
      (await status(page).getAttribute('data-note')) === 'hint',
      `${label}: lesson ${n}: a legal move that is not the one asked for gets the lesson's hint`,
    );
    check(
      (await page.locator(`svg.board [data-piece][data-at="${slowOne}"]`).count()) === 0,
      `${label}: lesson ${n}: and that move is not played`,
    );
  }
  await shot(page, `${slug}-lesson-${n}`);
  await page.locator(`[data-hit="${to}"]`).click();
  await page.locator('.lesson-card .status[data-solved]').waitFor({ timeout: TIMEOUT });
  check(
    (await page.locator(`svg.board [data-piece][data-at="${to}"]`).count()) === 1,
    `${label}: lesson ${n}: the move is played`,
  );
  if (n === 7) {
    const text = await status(page).innerText();
    check(/Checkmate/.test(text), `${label}: the last lesson ends in checkmate ("${text}")`);
  }
  await shot(page, `${slug}-lesson-${n}-done`);
  await noSidewaysScroll(page, `${label} (lesson ${n})`);
}

async function lessonsRun(browser, options, size, offline) {
  const label = `${size} · ${offline ? 'offline' : 'online'}`;
  const slug = `${size.replace(/\W+/g, '')}-${offline ? 'offline' : 'online'}`;
  const { context, page, errors } = await open(browser, options, label);
  await page.goto(BASE);
  await kept(page);
  if (offline) {
    await context.setOffline(true);
    await page.reload();
  }
  // From the home page offer.
  const offer = page.locator('[data-learn-offer]');
  await offer.waitFor({ timeout: TIMEOUT });
  check(
    (await offer.innerText()) === 'Learn by playing (about 3 minutes)',
    `${label}: the home page offers "Learn by playing (about 3 minutes)"`,
  );
  await shot(page, `${slug}-home`);
  await offer.click();
  await page.waitForURL(`${BASE}/learn`);
  await page.locator('#lesson-title').waitFor({ timeout: TIMEOUT });
  check(true, `${label}: the offer opens the lessons${offline ? ' with the network off' : ''}`);

  for (let n = 1; n <= 3; n++) {
    await play(page, n, label, slug);
    await page.getByRole('button', { name: 'Next lesson' }).click();
  }
  // A reload resumes at the first lesson not done.
  await page.reload();
  await atLesson(page, 4, `${label} (after a reload)`);
  // Skip lesson 4, then come back to it from the list.
  await page.getByRole('button', { name: 'Skip this lesson' }).click();
  await atLesson(page, 5, `${label} (after a skip)`);
  await page.getByRole('button', { name: /^Lesson 4,/ }).click();
  await play(page, 4, label, slug);
  await page.getByRole('button', { name: 'Next lesson' }).click();
  await play(page, 5, label, slug);
  await page.getByRole('button', { name: 'Next lesson' }).click();
  await play(page, 6, label, slug);
  await page.getByRole('button', { name: 'Next lesson' }).click();
  await play(page, 7, label, slug);
  await page.getByRole('button', { name: 'Finish' }).click();
  await page.locator('[data-finished]').waitFor({ timeout: TIMEOUT });
  check(
    (await page.locator('#learn-done-title').innerText()) === 'You know the basics',
    `${label}: the end of the lessons says so`,
  );
  await shot(page, `${slug}-finished`);
  await noSidewaysScroll(page, `${label} (finished)`);

  // All seven done: a reload opens the first again, with every lesson marked done.
  await page.reload();
  await atLesson(page, 1, `${label} (all done, after a reload)`);
  check(
    (await page.locator('.lesson-step[data-done]').count()) === 7,
    `${label}: all seven lessons are marked done after a reload`,
  );

  // The keyboard alone: lesson 2, the Tail, with arrows and Enter.
  await page.getByRole('button', { name: /^Lesson 2,/ }).click();
  await atLesson(page, 2, label);
  await checkArrows(page, check, `${label} (lesson 2)`);
  await checkAxe(page, check, `${label} (lesson 2)`);
  await page.locator('[data-hit="a5"]').focus();
  await page.keyboard.press('Enter');
  check(
    (await page.locator('svg.board [data-target="e5"]').count()) === 1,
    `${label}: Enter picks up the Tail and marks e5`,
  );
  // The board is drawn from Light's seat: file a is on the left, so e5 is four squares to the right.
  for (let i = 0; i < 4; i++) await page.keyboard.press('ArrowRight');
  check(
    (await page.evaluate(() => document.activeElement?.getAttribute('data-hit'))) === 'e5',
    `${label}: four presses of ArrowRight go from a5 to the marked square e5`,
  );
  await page.keyboard.press('Enter');
  await page.locator('.lesson-card .status[data-solved]').waitFor({ timeout: TIMEOUT });
  check(
    await page.evaluate(() => document.activeElement?.textContent === 'Next lesson'),
    `${label}: the keyboard move is played and focus is on "Next lesson"`,
  );

  // The Quick Start Guide in a game offers the lessons too.
  await page.goto(BASE);
  await page.locator('button.mode[data-players="2"]').click();
  const card = page.locator('li.ruleset', { has: page.getByText('Standard', { exact: true }) });
  await card.getByRole('button', { name: 'Play', exact: true }).click();
  await page.locator('svg.board').waitFor({ timeout: TIMEOUT });
  await page.getByRole('button', { name: 'Quick Start Guide' }).click();
  const guideOffer = page.locator('.rules-screen [data-learn-offer]');
  check((await guideOffer.count()) === 1, `${label}: the Quick Start Guide offers the lessons`);
  await shot(page, `${slug}-guide`);
  await guideOffer.click();
  await page.waitForURL(`${BASE}/learn`);
  await page.locator('#lesson-title').waitFor({ timeout: TIMEOUT });
  check(true, `${label}: the Quick Start Guide's link opens the lessons`);

  // From the end of the lessons into a game of Standard.
  await page.getByRole('button', { name: /^Lesson 7,/ }).click();
  await play(page, 7, label, slug);
  await page.getByRole('button', { name: 'Finish' }).click();
  await page.getByRole('button', { name: 'Play a game of Standard' }).click();
  await page.locator('svg.board').waitFor({ timeout: TIMEOUT });
  check(
    (await page.locator('.panel .status').first().innerText()).includes('to move'),
    `${label}: "Play a game of Standard" starts a game`,
  );
  check(
    errors.length === 0,
    `${label}: no errors on the page${errors.length ? `\n${errors.join('\n')}` : ''}`,
  );
  await context.close();
}

async function main() {
  await new Promise((resolve) => server.listen(PORT, '127.0.0.1', resolve));
  const browser = await chromium.launch();
  try {
    for (const [size, options] of [
      ['desktop', { viewport: { width: 1280, height: 900 } }],
      ['Pixel 7', { ...devices['Pixel 7'] }],
    ]) {
      await lessonsRun(browser, options, size, false);
      await lessonsRun(browser, options, size, true);
    }
    console.log('Learn by playing browser check passed');
  } finally {
    await browser.close();
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => server.close());
