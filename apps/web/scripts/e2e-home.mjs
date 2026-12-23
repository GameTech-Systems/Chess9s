// Browser check of the way into a game and what happens around it (audit, 23 Dec 2026), run after
// `pnpm build`: serves the built app (vite preview) and plays by clicking, on a desktop viewport
// and at Pixel 7 width (no sideways scroll):
//   Home: the first buttons are on the first screen; a game has its own address, so Back goes home
//     and Reload stays; games in progress on two rulesets are both offered and both come back.
//   Game: New game can be undone; a piece that cannot move says why; the Coast lights up as it
//     opens; the pawn's safe square and shield show; letters can be chosen; a finished game is
//     reviewed move by move.
//   Puzzles: one is solved by clicking.
// Needs Playwright with Chromium and axe-core (not dependencies of this repo; see lib/a11y.mjs):
//   pnpm build && node apps/web/scripts/e2e-home.mjs      (SHOTS=<directory> saves screenshots)
import { spawn } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkAxe } from './lib/a11y.mjs';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');

const root = fileURLToPath(new URL('../../../', import.meta.url));
const PORT = Number(process.env.E2E_PORT ?? 4177);
const BASE = `http://127.0.0.1:${PORT}`;
const TIMEOUT = 20_000;

const mate = JSON.parse(
  readFileSync(join(root, 'packages/engine/test/fixtures/games/hot-seat-mate.json'), 'utf8'),
);

if (!existsSync(join(root, 'apps/web/dist/index.html'))) {
  console.error('Build the app first (pnpm build).');
  process.exit(1);
}

const server = spawn(
  join(root, 'apps/web/node_modules/.bin/vite'),
  ['preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
  { cwd: join(root, 'apps/web'), stdio: ['ignore', 'pipe', 'pipe'], detached: true },
);
let log = '';
server.stdout.on('data', (d) => (log += d));
server.stderr.on('data', (d) => (log += d));
const stop = () => {
  try {
    process.kill(-server.pid, 'SIGTERM');
  } catch {
    // Already gone.
  }
};

const check = (ok, what) => {
  if (!ok) throw new Error(what);
  console.log(`ok   ${what}`);
};

async function waitForServer() {
  const until = Date.now() + 30_000;
  while (Date.now() < until) {
    if (server.exitCode !== null) throw new Error(`vite preview exited:\n${log}`);
    try {
      if ((await fetch(BASE)).ok) return;
    } catch {
      // Not up yet.
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`vite preview did not start:\n${log}`);
}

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

const click = async (page, ...squares) => {
  for (const at of squares) await page.locator(`[data-hit="${at}"]`).click();
};
const button = (page, name) => page.getByRole('button', { name, exact: true });
const moveCount = (page) => page.locator('ol.moves span').count();
const said = (page, text) =>
  page.waitForFunction((t) => document.querySelector('[data-announcer]')?.textContent === t, text, {
    timeout: TIMEOUT,
  });
const path = (page) => new URL(page.url()).pathname;

async function home(page, label) {
  await page.goto(BASE);
  const start = button(page, 'Play the computer');
  const { y, height } = await start.boundingBox();
  const screen = page.viewportSize().height;
  check(y + height <= screen, `${label}: Play the computer is on the first screen (${y})`);
  await noSidewaysScroll(page, `${label} home`);
  await checkAxe(page, check, `${label} home`);
  await shot(page, `${label}-home`);

  // Against the computer, on Dark (Dark moves first).
  await start.click();
  check(path(page) === '/play/standard-2p', `${label}: a game has its own address`);
  await page.getByText('Against the computer · Medium').waitFor({
    // Phones hide the line under the title while a game is on.
    state: 'attached',
    timeout: TIMEOUT,
  });
  check(
    (await page.getByRole('group', { name: 'Play as' }).count()) === 1,
    `${label}: the side and level are asked for before the first move`,
  );
  await shot(page, `${label}-setup`);
  await click(page, 'e8', 'e6');
  await page.waitForFunction(() => document.querySelectorAll('ol.moves span').length === 2, null, {
    timeout: TIMEOUT,
  });
  await page.reload();
  await page.locator('svg.board').waitFor({ timeout: TIMEOUT });
  check((await moveCount(page)) === 2, `${label}: Reload stays in the game`);
  await page.goBack();
  await page.getByText('Continue your game').waitFor({ timeout: TIMEOUT });
  check(path(page) === '/', `${label}: Back goes to the home page`);

  // A second ruleset does not cost the first game.
  const easy = page.locator('li.ruleset', { has: page.getByText('Easy Start', { exact: true }) });
  await easy.getByRole('button', { name: 'Play', exact: true }).click();
  await page.getByText('Two players, one screen').waitFor({ state: 'attached', timeout: TIMEOUT });
  await click(page, 'e2', 'e4');
  await page.getByRole('link', { name: /home$/ }).click();
  check(
    (await page.locator('.continue li').count()) === 2,
    `${label}: both games in progress are offered`,
  );
  await noSidewaysScroll(page, `${label} home with games to continue`);
  await shot(page, `${label}-continue`);
  await button(page, 'Continue Standard').click();
  await page.locator('svg.board').waitFor({ timeout: TIMEOUT });
  check((await moveCount(page)) === 2, `${label}: the first game comes back`);

  // New game, undone; and kept through a reload until the new game has a move.
  await button(page, 'New game').click();
  check((await moveCount(page)) === 0, `${label}: New game starts one`);
  await button(page, 'Undo new game').click();
  check((await moveCount(page)) === 2, `${label}: and Undo new game brings the last one back`);
  await button(page, 'New game').click();
  await page.reload();
  await page.locator('svg.board').waitFor({ timeout: TIMEOUT });
  check((await moveCount(page)) === 2, `${label}: a reload before the first move loses nothing`);

  // The other way to play puts the game aside the same way.
  await page.goto(BASE);
  await button(page, 'Play a friend').click();
  await button(page, 'On this screen').click();
  await button(page, 'Undo new game').waitFor({ timeout: TIMEOUT });
  check((await moveCount(page)) === 0, `${label}: Play a friend starts a new game`);
}

async function game(page, label) {
  await page.goto(`${BASE}/play/draft-2p`);
  await page.locator('svg.board').waitFor({ timeout: TIMEOUT });
  check((await page.locator('[data-picture]').count()) === 37, `${label}: 37 pieces are pictures`);

  await click(page, 'a9');
  const closed = 'The Coast is closed. Move the Dragon Tail from A5 to E5 to open it.';
  check((await page.locator('[data-why]').innerText()) === closed, `${label}: says why not`);
  await said(page, closed);
  // The same reason, over a piece already picked up: the reason is what is read out.
  await click(page, 'b8', 'a9');
  await said(page, closed);
  await click(page, 'd8');
  check((await page.locator('[data-why]').count()) === 0, `${label}: and stops saying it`);
  check(
    (await page.locator('[data-safe="d4"] [data-shield]').count()) === 1,
    `${label}: the picked-up pawn's safe square is marked`,
  );
  await shot(page, `${label}-safe`);

  await click(page, 'd8');
  await click(page, 'a5', 'e5');
  await page.locator('[data-coast-opened]').waitFor({ timeout: TIMEOUT });
  check(true, `${label}: the Coast lights up as it opens`);
  await page.locator('[data-coast-opened]').waitFor({ state: 'detached', timeout: TIMEOUT });
  await checkAxe(page, check, `${label} game`);
  await noSidewaysScroll(page, `${label} game`);

  await page.getByText('More', { exact: true }).click();
  await button(page, 'Letters on pieces').click();
  check((await page.locator('[data-picture]').count()) === 0, `${label}: letters can be chosen`);
  await page.reload();
  await page.locator('svg.board').waitFor({ timeout: TIMEOUT });
  check((await page.locator('[data-picture]').count()) === 0, `${label}: and are remembered`);
  await page.getByText('More', { exact: true }).click();
  await button(page, 'Letters on pieces').click();

  await button(page, 'Quick Start Guide').click();
  check((await page.locator('[data-guide]').count()) === 4, `${label}: the guide shows the pieces`);
  await checkAxe(page, check, `${label} guide`);
  if (process.env.SHOTS)
    await page
      .locator('.piece-guide')
      .screenshot({ path: join(process.env.SHOTS, `${label}-guide.png`) });
  await button(page, 'Close').click();
}

/** A whole game under Good Practice, from the engine's fixtures, then its review. */
async function review(page, label) {
  await button(page, 'New game').click();
  for (const notation of mate.moves) {
    const [from, to] = notation.split('=')[0].split(/[-x]/);
    await click(page, from, to);
  }
  await button(page, 'Review this game').click();
  const n = mate.moves.length;
  const text = () => page.locator('.review [role="status"]').innerText();
  check((await text()) === `The start, before ${n} moves`, `${label}: the review starts at 0`);
  check((await page.locator('svg.board [data-piece]').count()) === 37, `${label}: with 37 pieces`);
  await button(page, 'Forward').click();
  check((await text()).startsWith(`Move 1 of ${n}: Dark `), `${label}: Forward: ${await text()}`);
  check((await page.locator('ol.moves [data-shown]').count()) === 1, `${label}: the list follows`);
  await page.getByRole('slider', { name: 'Moves shown' }).press('End');
  check((await text()).startsWith(`Move ${n} of ${n}`), `${label}: the slider reaches the end`);
  await noSidewaysScroll(page, `${label} review`);
  await checkAxe(page, check, `${label} review`);
  await shot(page, `${label}-review`);
  await button(page, 'Close review').click();
}

async function puzzle(page, label) {
  await page.goto(`${BASE}/puzzles`);
  await page.locator('#lesson-title').waitFor({ timeout: TIMEOUT });
  await checkAxe(page, check, `${label} puzzles`);
  await noSidewaysScroll(page, `${label} puzzles`);
  await shot(page, `${label}-puzzle`);
  const status = page.locator('.lesson-card .status');
  await click(page, 'f2', 'f3');
  check((await status.getAttribute('data-note')) === 'wrong', `${label}: a wrong move is refused`);
  await click(page, 'f2', 'f8');
  check((await status.getAttribute('data-note')) === 'first', `${label}: the key move is played`);
  // Try each Rook and Head move until one is checkmate.
  for (const side of ['f8', 'h6']) {
    if ((await status.getAttribute('data-note')) === 'solved') break;
    await click(page, side);
    const targets = await page
      .locator('svg.board [data-target]')
      .evaluateAll((els) => els.map((el) => el.getAttribute('data-target')));
    for (const to of targets) {
      const selected = await page.locator('[data-selected]').count();
      if (!selected) await click(page, side);
      await click(page, to);
      if ((await status.getAttribute('data-note')) === 'solved') break;
    }
  }
  check((await status.innerText()) === 'Checkmate. Light wins.', `${label}: it ends in checkmate`);
  await button(page, 'Next puzzle').click();
  await page.reload();
  await page.locator('#lesson-title').waitFor({ timeout: TIMEOUT });
  check(
    (await page.locator('.lesson-step[data-done]').count()) === 1,
    `${label}: the solved puzzle is remembered`,
  );
}

const run = async () => {
  await waitForServer();
  const browser = await chromium.launch();
  try {
    for (const [label, options] of [
      ['desktop', { viewport: { width: 1280, height: 800 } }],
      ['pixel7', devices['Pixel 7']],
    ]) {
      const context = await browser.newContext(options);
      const page = await context.newPage();
      page.on('pageerror', (e) => {
        throw e;
      });
      await home(page, label);
      await game(page, label);
      await review(page, label);
      await puzzle(page, label);
      await context.close();
    }
  } finally {
    await browser.close();
  }
};

run()
  .then(() => console.log('All good.'))
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(stop);
