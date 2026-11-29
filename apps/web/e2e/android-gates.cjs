// Android pre-build gates (testcases.md §10.1): run against a PRODUCTION build (`next build && next start -p 3200`)
// with ANDROID_CERT_SHA256 set. Checks the install files, Chrome's installability verdict, the offline page
// and Digital Asset Links.
const { chromium, devices } = require('playwright');
const BASE = process.env.GATES_BASE || 'http://localhost:3200';
const r = [];
const check = (n, ok, x = '') => r.push(`${ok ? 'PASS' : 'FAIL'}  ${n}${x ? '  ' + x : ''}`);

(async () => {
  // AND-PRE-02: manifest + icons, reachable without logging in
  const man = await fetch(`${BASE}/manifest.webmanifest`);
  const m = await man.json().catch(() => ({}));
  check('manifest served without login', man.status === 200 && /manifest\+json|json/.test(man.headers.get('content-type') || ''));
  check('manifest: name, standalone, start_url, theme', m.short_name === 'FitEat' && m.display === 'standalone' && m.start_url === '/dashboard' && !!m.theme_color);
  const sizes = (m.icons || []).map((i) => `${i.sizes}/${i.purpose}`);
  check('manifest: 192 + 512 + maskable icons', sizes.includes('192x192/any') && sizes.includes('512x512/any') && sizes.includes('512x512/maskable'), sizes.join(' '));
  for (const i of m.icons || []) {
    const res = await fetch(`${BASE}${i.src}`);
    check(`icon ${i.src} is a PNG`, res.status === 200 && res.headers.get('content-type') === 'image/png');
  }

  // AND-PRE-03: service worker + offline page
  const sw = await fetch(`${BASE}/sw.js`);
  check('service worker served, not cached', sw.status === 200 && /no-store/.test(sw.headers.get('cache-control') || ''));
  const off = await fetch(`${BASE}/offline.html`);
  check('offline page served without login', off.status === 200 && /You're offline/.test(await off.text()));

  // AND-PRE-04: Digital Asset Links
  const al = await fetch(`${BASE}/.well-known/assetlinks.json`);
  const links = await al.json().catch(() => null);
  const st = Array.isArray(links) ? links[0] : null;
  check('assetlinks.json served as JSON', al.status === 200 && /json/.test(al.headers.get('content-type') || ''));
  check('assetlinks: package + SHA-256 fingerprint', st?.target?.package_name === (process.env.ANDROID_PACKAGE_NAME || 'app.fiteat') && /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/.test(st?.target?.sha256_cert_fingerprints?.[0] || ''), JSON.stringify(st?.target || links));

  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'] });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/login`, { waitUntil: 'networkidle' });
  // Chrome's own installability verdict (what Android/TWA relies on)
  const cdp = await ctx.newCDPSession(p);
  const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors');
  check('Chrome says the app is installable', installabilityErrors.length === 0, JSON.stringify(installabilityErrors));
  check('page links the manifest', await p.$('link[rel=manifest]') !== null);
  check('theme colour meta set', (await p.getAttribute('meta[name=theme-color]', 'content')) === '#039855');

  // Service worker takes control, then offline navigation shows our page
  await p.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.ready.then(() => true), null, { timeout: 15000 });
  await p.reload({ waitUntil: 'networkidle' });
  const controlled = await p.evaluate(() => Boolean(navigator.serviceWorker.controller));
  check('service worker controls the page', controlled);
  await ctx.setOffline(true);
  await p.goto(`${BASE}/dashboard`).catch(() => {});
  await p.waitForTimeout(500);
  check('offline: FitEat offline page, not Chrome error', /You're offline/.test(await p.textContent('body').catch(() => '')));
  await ctx.setOffline(false);
  await b.close();

  console.log(r.join('\n'));
  console.log(`\n${r.filter((x) => x.startsWith('PASS')).length}/${r.length} passed`);
  process.exit(r.some((x) => x.startsWith('FAIL')) ? 1 : 0);
})().catch((e) => { console.log(r.join('\n')); console.error(e); process.exit(1); });
