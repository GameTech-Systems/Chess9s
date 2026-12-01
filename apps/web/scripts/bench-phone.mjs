// The computer on phones (S107, D101): how long each level takes to move with Chromium's CPU
// throttled to 1x, 4x and 6x at Pixel 7 width, and what the worker's warm-up saves. Run after
// `pnpm build`; writes docs/benchmarks/phone-computer.md (and .json) unless --no-write.
//   node apps/web/scripts/bench-phone.mjs [--no-write]
// Needs Playwright with Chromium (not a dependency of this repo).
//
// Chromium refuses CPU throttling on worker targets ("only supported for pages, not workers"), so
// the search is measured on the page's thread: the same code the worker runs (computerReply, with
// the worker's clock for the Hard limit), loaded as a script and run under the page's throttle.
// The worker's own start-up is measured with a real worker, the page throttled, the worker not.
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const root = fileURLToPath(new URL('../../../', import.meta.url));
const dist = join(root, 'apps/web/dist');
const write = !process.argv.includes('--no-write');
const RATES = [1, 4, 6];
const LEVELS = [
  ['Easy', 'Easy', false],
  ['Medium', 'Medium', false],
  ['Hard (no limit)', 'Hard', false],
  ['Hard (3 s limit)', 'Hard', true],
];
const TRIALS = 5;

// ---- The search as one script for the page.
const out = mkdtempSync(join(tmpdir(), 'bench-phone-'));
await build({
  configFile: false,
  logLevel: 'silent',
  root: join(root, 'apps/web'),
  resolve: {
    alias: [
      {
        find: /^(.*\/|#)schema-check$/,
        replacement: join(root, 'packages/engine/src/rules/schema-check.static.ts'),
      },
    ],
  },
  build: {
    outDir: out,
    emptyOutDir: true,
    minify: false,
    lib: {
      entry: join(root, 'apps/web/scripts/bench-phone-entry.ts'),
      formats: ['iife'],
      name: 'benchEntry',
      fileName: () => 'bench.js',
    },
  },
});
const script = readFileSync(join(out, 'bench.js'), 'utf8');
rmSync(out, { recursive: true, force: true });

// ---- A static server for the built app.
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css' };
const server = createServer((req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname));
  try {
    const file = join(dist, path === '/' ? 'index.html' : path);
    const body = readFileSync(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}`;
const workerAsset = readdirSync(join(dist, 'assets')).find((f) => /^bot\.worker-.*\.js$/.test(f));

const browser = await chromium.launch();
const context = await browser.newContext({ ...devices['Pixel 7'] });
const page = await context.newPage();
await page.goto(base + '/');
await page.addScriptTag({ content: script });
const cdp = await context.newCDPSession(page);

const results = { search: {}, worker: {} };
const median = (xs) => [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)];

for (const rate of RATES) {
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  results.search[rate] = {};
  for (const [name, level, limited] of LEVELS) {
    // The computer plays Dark, who moves first; a quick Easy reply stands in for the person.
    results.search[rate][name] = await page.evaluate(
      ({ level, limited }) => {
        let seed = 7;
        const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        const { computerReply, ref } = window.bench;
        const clock = limited ? () => performance.now() : undefined;
        const moves = [];
        const times = [];
        for (let i = 0; i < 3; i++) {
          const t = performance.now();
          const move = computerReply(ref, moves, random, undefined, level, [], clock);
          times.push(Math.round(performance.now() - t));
          moves.push(move);
          moves.push(computerReply(ref, moves, random, undefined, 'Easy'));
        }
        return times;
      },
      { level, limited },
    );
    console.log(rate + 'x', name, results.search[rate][name].join(' / '), 'ms');
  }
  // A real worker: asked at once (cold), and asked after it had loaded (warm), for an Easy move,
  // so what is timed is mostly the start-up that the warm-up moves ahead of the first move.
  results.worker[rate] = await page.evaluate(
    async ({ url, TRIALS }) => {
      const { ref } = window.bench;
      const request = { id: 1, ruleset: ref, moves: [], level: 'Easy' };
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      const ask = (w) =>
        new Promise((resolve) => {
          w.onmessage = () => resolve();
          w.postMessage(request);
        });
      const trial = async (warm) => {
        const t0 = performance.now();
        const w = new Worker(url, { type: 'module' });
        if (warm) await sleep(1500);
        const t1 = performance.now();
        await ask(w);
        const t2 = performance.now();
        w.terminate();
        return Math.round(t2 - (warm ? t1 : t0));
      };
      await trial(false); // The script is cached after this.
      const cold = [];
      const warm = [];
      for (let i = 0; i < TRIALS; i++) {
        cold.push(await trial(false));
        warm.push(await trial(true));
      }
      return { cold, warm };
    },
    { url: `${base}/assets/${workerAsset}`, TRIALS },
  );
  const w = results.worker[rate];
  console.log(rate + 'x worker first move: cold', median(w.cold), 'ms, warm', median(w.warm), 'ms');
}
await browser.close();
server.close();

// ---- The table.
const n = (x) => x.toLocaleString('en');
const row = (name, rate) => {
  const t = results.search[rate][name];
  return `${t.map(n).join(' / ')} (max ${n(Math.max(...t))})`;
};
const over = (name, rate) => Math.max(...results.search[rate][name]) > 3000;
const date = new Date().toISOString().slice(0, 10);
const md = [
  '# The computer on phones: timing',
  '',
  `${date} (S107, D101). Pixel 7 width (412 px), Chromium with the CPU throttled to 1x (none), 4x and 6x (Emulation.setCPUThrottlingRate). The computer plays Dark, who moves first, on the default ruleset; a quick Easy reply stands in for the person. Each cell is the time of the computer's first three moves, in milliseconds. Times are from the machine that ran it (a container with no GPU); a real phone is a tester task (docs/launch/tester-tasks.md).`,
  '',
  '## How long a move takes',
  '',
  "Chromium cannot throttle a Web Worker (its DevTools protocol answers \"only supported for pages, not workers\"), so these run the worker's own code (`computerReply`, with the worker's clock for the Hard limit) on the throttled page thread. The code and the positions are the worker's; only the thread differs.",
  '',
  `| Level | ${RATES.map((r) => (r === 1 ? 'No throttle' : `${r}x slower`)).join(' | ')} |`,
  `| --- | ${RATES.map(() => '---').join(' | ')} |`,
  ...LEVELS.map(([name]) => `| ${name} | ${RATES.map((r) => row(name, r)).join(' | ')} |`),
  '',
  `"Hard (no limit)" is the fixed 20,000-position budget that \`pnpm sim\` and \`pnpm bench\` keep (D59); "Hard (3 s limit)" is what the browser plays: at 3,000 ms it stops at its best move so far.`,
  '',
  over('Hard (no limit)', 4)
    ? 'Without the limit, Hard takes more than 3 seconds a move at 4x, so D101 applies: browser play stops Hard at its best move so far after 3 seconds. With it, a move takes a little over 3 seconds at most (the clock is read every 256 positions, and a position finishes before the search stops).'
    : 'Without the limit, Hard takes 3 seconds or less a move at 4x, so D101 does not need the limit here; it stays as a safeguard for slower phones.',
  '',
  '## What the warm-up saves',
  '',
  'Time from asking for an Easy move to its answer, in milliseconds (median of 5), with a real worker. Cold: the worker is started when the move is asked for (before S107). Warm: it was started when the game opened and has had 1.5 s to load. The page is throttled; the worker thread is not (see above), so on a phone the saving is larger than shown.',
  '',
  '| | ' + RATES.map((r) => (r === 1 ? 'No throttle' : `${r}x slower`)).join(' | ') + ' |',
  `| --- | ${RATES.map(() => '---').join(' | ')} |`,
  `| Cold | ${RATES.map((r) => median(results.worker[r].cold)).join(' | ')} |`,
  `| Warm | ${RATES.map((r) => median(results.worker[r].warm)).join(' | ')} |`,
  '',
].join('\n');
if (write) {
  writeFileSync(join(root, 'docs/benchmarks/phone-computer.md'), md);
  writeFileSync(
    join(root, 'docs/benchmarks/phone-computer.json'),
    JSON.stringify({ date, rates: RATES, ...results }, null, 2) + '\n',
  );
  console.log('wrote docs/benchmarks/phone-computer.md');
} else console.log(md);
