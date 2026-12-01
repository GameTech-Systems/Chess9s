import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { createServer, defineConfig, type Plugin } from 'vite';
import { writeServiceWorker } from './src/offline/build-sw.mjs';

const engineRules = (file: string) =>
  fileURLToPath(new URL(`../../packages/engine/src/rules/${file}`, import.meta.url));

const resolve = {
  alias: [{ find: /^(.*\/|#)schema-check$/, replacement: engineRules('schema-check.static.ts') }],
};

// Static pages (S109): once the build has written the app, write an HTML file for each public page
// (src/static/pages.tsx) from the built index.html: its own title, description, canonical address,
// Open Graph tags and text for a reader without JavaScript. The pages are drawn by the app's own
// components, so they are loaded through a short-lived Vite server rather than bundled.
async function writePages(root: string, outDir: string): Promise<void> {
  const server = await createServer({
    root,
    configFile: false,
    resolve,
    logLevel: 'warn',
    appType: 'custom',
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const pages = await server.ssrLoadModule('/src/static/pages.tsx');
    (pages.writeStaticPages as (dist: string) => string[])(outDir);
  } finally {
    await server.close();
  }
}

// Offline play (decision 0025, D89): once the build has written every file, write dist/sw.js with
// the precache list made from them. To ship the recovery worker instead (item 8), copy
// src/offline/recovery-sw.js to dist/sw.js here in place of writeServiceWorker, and remove the
// registration from main.tsx in the same release (see recovery-sw.js).
//
// The static pages (S109) are written first and in the same hook: closeBundle hooks may run side by
// side, and the precache list and its version must cover the pages.
const offline = (): Plugin => {
  let outDir = 'dist';
  let root = '.';
  return {
    name: 'chess9s-offline',
    apply: 'build',
    configResolved(config) {
      root = config.root;
      outDir = fileURLToPath(new URL(config.build.outDir, `file://${config.root}/`));
    },
    async closeBundle() {
      await writePages(root, outDir);
      writeServiceWorker(outDir);
    },
  };
};

// The page and the computer's worker ship without Ajv, which compiles schemas with `new Function`
// and would force `unsafe-eval` into the Content-Security-Policy (see public/_headers). The rules
// data is bundled as static JSON and `pnpm build` validates it against its schemas first.
export default defineConfig({
  plugins: [react(), offline()],
  // MIT and the other permissive licenses ask that their notices travel with the code, and the
  // bundles carry no comments, so the build writes every bundled package's license to this file.
  // The footer links to it (/third-party-licenses.txt).
  // `pnpm dev` serves the app only; online play needs the Worker too (`wrangler dev`, port 8787).
  // This sends /api (rooms and their sockets) to it, so a dev page can make and join rooms.
  server: { proxy: { '/api': { target: 'http://127.0.0.1:8787', ws: true } } },
  build: { license: { fileName: 'third-party-licenses.txt' } },
  resolve,
});
