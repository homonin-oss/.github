// Render the org profile plates headlessly.
//   node tools/plates/render.js [plate ...] [--preview]
// HOMONIN_MEDIA: the homonin-landing media folder (engravings, glyphs).
// HOMONIN_UIPLAN: design/ui-plan, for the anatomy and formats sample data (figdata.js).
// HOMONIN_FONTS: a folder with the house woff2 files (Cormorant Garamond, Jost, JetBrains Mono).
// Output: profile/<plate>.gif|png (--preview: one key frame as PNG into tools/plates/out/)
const path = require('path');
const fs = require('fs');
const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');

const ROOT = path.resolve(__dirname, '../..');
const MEDIA = process.env.HOMONIN_MEDIA || path.resolve(ROOT, '../homonin-landing/apps/web/public/media');
const FONTS = process.env.HOMONIN_FONTS || path.resolve(ROOT, 'fonts');
const UIPLAN = process.env.HOMONIN_UIPLAN || path.resolve(ROOT, '../design/ui-plan');
const TYPES = { '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

(async () => {
  const args = process.argv.slice(2);
  const preview = args.includes('--preview');
  const plates = args.filter((a) => !a.startsWith('--'));
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    page.on('console', (m) => console.log('[page]', m.text()));
    page.on('pageerror', (e) => console.error('[page error]', e.message));
    const serve = (route) => {
      const p = decodeURIComponent(new URL(route.request().url()).pathname);
      if (p === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' });
      const file = p.startsWith('/media/') ? path.join(MEDIA, p.slice(7))
        : p.startsWith('/fonts/') ? path.join(FONTS, p.slice(7))
        : p.startsWith('/ui/') ? path.join(UIPLAN, p.slice(4))
        : path.join(__dirname, p);
      if (!fs.existsSync(file)) return route.fulfill({ status: 404, body: 'missing ' + file });
      route.fulfill({ contentType: TYPES[path.extname(file)] || 'application/octet-stream', body: fs.readFileSync(file) });
    };
    await page.route('http://plates.local/**', serve);
    await page.goto('http://plates.local/');
    await page.addScriptTag({ url: 'http://plates.local/engine.js' });
    await page.addScriptTag({ url: 'http://plates.local/plates.js' });
    await page.evaluate(() => loadFonts());
    const names = plates.length ? plates : [...await page.evaluate(() => Object.keys(PLATES)), 'homonin-abstract'];
    for (const name of names) {
      if (name === 'homonin-abstract') {
        // the abstract is HTML (a landing label window), so it is a screenshot, not a plate
        const shot = await browser.newPage({ viewport: { width: 1280, height: 400 }, deviceScaleFactor: 2 });
        await shot.route('http://plates.local/**', serve);
        await shot.goto('http://plates.local/abstract.html');
        await shot.evaluate(() => document.fonts.ready);
        const out = path.join(preview ? path.join(__dirname, 'out') : path.join(ROOT, 'profile'), 'homonin-abstract.png');
        await shot.screenshot({ path: out, fullPage: true });
        console.log(`homonin-abstract -> ${path.relative(ROOT, out)} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
        await shot.close();
        continue;
      }
      const t = Date.now();
      const res = await page.evaluate(async ({ name, preview }) => {
        const r = await PLATES[name]();
        if (preview || r.frames.length === 1) return { ext: 'png', data: toPNG(r.frames[preview ? (r.preview ?? 0) : 0]).split(',')[1] };
        return { ext: 'gif', data: b64(encodeGIF(r.frames, r.delays)) };
      }, { name, preview });
      const outDir = preview ? path.join(__dirname, 'out') : path.join(ROOT, 'profile');
      fs.mkdirSync(outDir, { recursive: true });
      const out = path.join(outDir, `${name}.${res.ext}`);
      fs.writeFileSync(out, Buffer.from(res.data, 'base64'));
      console.log(`${name} -> ${path.relative(ROOT, out)} (${(fs.statSync(out).size / 1024).toFixed(0)} KB, ${((Date.now() - t) / 1000).toFixed(1)}s)`);
    }
  } finally {
    await browser.close();
  }
})();
