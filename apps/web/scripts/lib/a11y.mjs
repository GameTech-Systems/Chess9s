// Keyboard and screen-reader checks shared by the browser scripts (S108). Each takes a Playwright
// page that shows a board to play on, and the script's own `check(ok, what)`.
//
// axe-core (MPL-2.0) is not a dependency of this repo, like Playwright: point AXE_CORE at its
// axe.min.js (`npm i axe-core` somewhere, then AXE_CORE=<dir>/node_modules/axe-core/axe.min.js),
// or have it resolvable from here.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

let axeSource;
function axe() {
  if (axeSource) return axeSource;
  const path = process.env.AXE_CORE ?? require.resolve('axe-core/axe.min.js');
  axeSource = readFileSync(path, 'utf8');
  return axeSource;
}

const focused = (page) =>
  page.evaluate(() => {
    const el = document.activeElement;
    const r = el?.getBoundingClientRect();
    return {
      at: el?.getAttribute('data-hit') ?? null,
      inBoard: !!el?.closest('svg.board'),
      x: r ? r.x + r.width / 2 : 0,
      y: r ? r.y + r.height / 2 : 0,
      w: r?.width ?? 1,
    };
  });

/**
 * The board is one tab stop; each arrow key moves focus one square the way it is drawn on this
 * screen (whatever seat the board is turned to); Tab leaves the board in one step and Shift+Tab
 * comes back to the square focus left.
 */
export async function checkArrows(page, check, label) {
  const board = page.locator('svg.board').first();
  const stops = await board.locator('[data-hit][tabindex="0"]').count();
  check(stops === 1, `${label}: the board is one tab stop (${stops})`);
  // The Center is in the middle of the screen from every seat, so all four moves exist from it.
  await board.locator('[data-hit="e5"]').focus();
  const moves = [
    ['ArrowRight', 'ArrowLeft', 1, 0],
    ['ArrowDown', 'ArrowUp', 0, 1],
    ['ArrowLeft', 'ArrowRight', -1, 0],
    ['ArrowUp', 'ArrowDown', 0, -1],
  ];
  for (const [key, back, dx, dy] of moves) {
    const from = await focused(page);
    await page.keyboard.press(key);
    const to = await focused(page);
    const stepX = (to.x - from.x) / from.w;
    const stepY = (to.y - from.y) / from.w;
    check(
      to.at !== null &&
        to.at !== from.at &&
        Math.abs(stepX - dx) < 0.2 &&
        Math.abs(stepY - dy) < 0.2,
      `${label}: ${key} moves focus one square that way, as drawn (${from.at} to ${to.at})`,
    );
    await page.keyboard.press(back);
  }
  check((await focused(page)).at === 'e5', `${label}: the arrows came back to e5`);
  await page.keyboard.press('Tab');
  check(!(await focused(page)).inBoard, `${label}: Tab leaves the board in one step`);
  await page.keyboard.press('Shift+Tab');
  check((await focused(page)).at === 'e5', `${label}: Shift+Tab comes back to the square left`);
  // The edge stops focus; it does not wrap.
  const edge = await page.evaluate(() => {
    const cells = [...document.querySelectorAll('svg.board [data-hit]')].map((el) => {
      const r = el.getBoundingClientRect();
      return { at: el.getAttribute('data-hit'), x: r.x, y: r.y };
    });
    return cells.sort((a, b) => a.y - b.y || a.x - b.x)[0].at; // the top-left square
  });
  await board.locator(`[data-hit="${edge}"]`).focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowLeft');
  check((await focused(page)).at === edge, `${label}: the arrows stop at the edge (${edge})`);
}

/**
 * The live region says what the player picks up and, put down, that the selection is cleared.
 * Needs a piece that can move (so: the player's turn).
 */
export async function checkAnnounce(page, check, label) {
  const live = page.locator('[data-announcer]');
  check((await live.count()) === 1, `${label}: one live region on the page`);
  check((await live.getAttribute('aria-live')) === 'polite', `${label}: the live region is polite`);
  const piece = page.locator('svg.board [data-hit][aria-label$=", can move"]').first();
  const at = await piece.getAttribute('data-hit');
  await piece.focus();
  await page.keyboard.press('Enter');
  await page.waitForFunction(
    () =>
      /picked up\. It can reach \d+ squares?\./.test(
        document.querySelector('[data-announcer]')?.textContent ?? '',
      ),
    null,
    { timeout: 5000 },
  );
  check(true, `${label}: picking up ${at} is announced with how far it can reach`);
  await page.keyboard.press('Enter');
  await page.waitForFunction(
    () => document.querySelector('[data-announcer]')?.textContent === 'Selection cleared.',
    null,
    { timeout: 5000 },
  );
  check(true, `${label}: putting the piece down is announced`);
}

/** The text the live region holds now. */
export const announced = (page) => page.locator('[data-announcer]').innerText();

/** axe finds no violations on the page as it stands. */
export async function checkAxe(page, check, label) {
  // evaluate, not addScriptTag: the Worker's CSP (script-src 'self') blocks an injected script.
  await page.evaluate(axe());
  const { violations } = await page.evaluate(() => window.axe.run(document));
  const lines = violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.nodes
        .map((n) => n.target.join(' '))
        .slice(0, 3)
        .join('; ')}`,
  );
  check(
    violations.length === 0,
    `${label}: axe finds no violations${lines.length ? `\n  ${lines.join('\n  ')}` : ''}`,
  );
}
