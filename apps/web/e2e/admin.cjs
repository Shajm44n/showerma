// Usage tracking in FitEat + the FitEat Admin app (http://localhost:3300), end to end.
const { chromium, devices } = require('playwright');
const S = process.env.E2E_OUT || require('path').join(__dirname, 'out'); require('fs').mkdirSync(S, { recursive: true });
const BASE = 'http://localhost:3100', ADMIN = 'http://localhost:3300', ADMIN_EMAIL = 'admin-e2e@example.com', ADMIN_PW = 'admin pass 11';
const r = []; const check = (n, ok, x = '') => r.push(`${ok ? 'PASS' : 'FAIL'}  ${n}${x ? '  ' + x : ''}`);
const SH = `${S}/shots-admin`; require('fs').mkdirSync(SH, { recursive: true });
const shot = (p, n) => p.screenshot({ path: `${SH}/${n}.png`, fullPage: true });
const closeBadge = async (p) => { for (let i = 0; i < 3 && await p.isVisible('[role=dialog][aria-label="New badge"]'); i++) { await p.tap('[role=dialog][aria-label="New badge"] button'); await p.waitForTimeout(300); } };
const go = async (p, path) => { await p.goto(BASE + path, { waitUntil: 'networkidle' }); await closeBadge(p); };

async function newUser(b, name, email = `${name.toLowerCase()}${Date.now()}@example.com`, pw = 'track pass 11') {
  const ctx = await b.newContext({ ...devices['Pixel 7'], timezoneId: 'Asia/Kolkata' });
  const a = await ctx.newPage();
  await a.goto(BASE + '/signup', { waitUntil: 'networkidle' });
  await a.fill('input[type=email]', email); await a.fill('input[autocomplete=new-password]', pw); await a.fill('input[autocomplete=off]', 'invite123');
  await a.check('form input[type=checkbox]'); await a.tap('button:has-text("Create account")'); await a.waitForURL('**/onboarding', { timeout: 20000 }); await a.waitForLoadState('networkidle');
  await a.fill('[name=name]', name); await a.fill('[name=age]', '30'); await a.fill('[name=heightCm]', '170'); await a.fill('[name=weightKg]', '70');
  await a.tap('button:has-text("Next")'); await a.fill('[name=dailyBudget]', '300'); await a.tap('button:has-text("Next")'); await a.tap('button:has-text("Finish")');
  await a.waitForURL('**/dashboard'); await closeBadge(a);
  return a;
}

(async () => {
  const b = await chromium.launch();
  const errors = [];

  // The admin's own FitEat account (created once; later runs just reuse it).
  const exists = await (await fetch(BASE + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PW }) })).ok;
  if (!exists) {
    const s = await fetch(BASE + '/api/auth/signup', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PW, inviteCode: 'invite123', consent: true }) });
    check('admin account created', s.ok, String(s.status));
  }

  // 1. A user who shares usage: screens, features, typed text, in-app actions
  const tag = `idiyappam${Date.now() % 100000}`;
  const u = await newUser(b, 'Meera'); u.on('pageerror', (e) => errors.push(e.message));
  for (const p of ['/plan', '/progress', '/calendar']) await go(u, p);
  const est = await u.evaluate(async (tag) => {
    const f = new FormData(); f.set('hint', `2 ${tag} with egg curry, whatsapp me on 98470 12345`);
    return (await fetch('/api/meals/estimate', { method: 'POST', body: f })).status;
  }, tag);
  check('meal description sent', est === 200, String(est));
  await u.evaluate(async () => { const res = await fetch('/api/companion', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: 'Is kappa ok for dinner?' }) }); await res.text(); });
  await go(u, '/meals');
  await u.fill('[data-testid=food-search]', 'appam'); await u.waitForTimeout(300);
  await u.tap('main li button:has-text("Appam") >> nth=0'); await u.tap('main button:text-is("Add")');
  await u.waitForSelector('[data-testid=portion-presets]'); await u.tap('[data-testid=portion-presets] button:text-is("½")');
  await u.tap('[data-testid=editor-save]'); await u.waitForSelector('text=You can edit it any time below');
  await go(u, '/onboarding');
  check('Profile shows "Help improve FitEat" (on by default)', await u.isChecked('[data-testid=analytics-toggle]'));
  const exported = await u.evaluate(async () => (await (await fetch('/api/account/export')).json()).usageEvents?.length ?? -1);
  check('my usage data is in "Download my data"', exported > 3, String(exported));

  // 2. A user who turns it off
  const o = await newUser(b, 'Ravi');
  await o.evaluate(async () => { const f = new FormData(); f.set('hint', 'secret opted out puttu'); await fetch('/api/meals/estimate', { method: 'POST', body: f }); });
  await go(o, '/onboarding');
  await o.tap('[data-testid=analytics-toggle]'); await o.waitForTimeout(800);
  check('turning analytics off sticks', !(await o.isChecked('[data-testid=analytics-toggle]')));
  await o.reload({ waitUntil: 'networkidle' });
  check('…after reload too', !(await o.isChecked('[data-testid=analytics-toggle]')));
  await go(o, '/plan'); // should not be recorded
  const optedOutEvents = await o.evaluate(async () => (await (await fetch('/api/account/export')).json()).usageEvents.length);
  check('opting out deletes and stops recording', optedOutEvents === 0, String(optedOutEvents));

  // Let after() callbacks finish.
  await new Promise((res) => setTimeout(res, 1500));

  // 3. Admin app: locked to admins
  const ac = await b.newContext({ viewport: { width: 1280, height: 900 } });
  const a = await ac.newPage(); a.on('pageerror', (e) => errors.push(e.message));
  await a.goto(ADMIN + '/', { waitUntil: 'networkidle' });
  check('admin redirects to sign in', a.url().endsWith('/login'));
  const direct = await fetch(ADMIN + '/text', { redirect: 'manual' });
  const man = await (await fetch(ADMIN + '/manifest.webmanifest')).json();
  const icon = await fetch(ADMIN + '/icons/icon-192.png');
  const links = await fetch(ADMIN + '/.well-known/assetlinks.json');
  check('admin is installable (manifest, icon, asset links)', man.name === 'FitEat Admin' && icon.ok && links.ok && Array.isArray(await links.json()));
  check('pages are closed without a session', direct.status >= 300 && direct.status < 400, String(direct.status));
  await a.fill('input[name=email]', 'meera@example.com'); await a.fill('input[name=password]', 'track pass 11'); await a.click('button:has-text("Sign in")');
  await a.waitForLoadState('networkidle');
  check('non-admin account refused', a.url().includes('/login') && await a.isVisible('[role=alert]'));
  await a.fill('input[name=email]', ADMIN_EMAIL); await a.fill('input[name=password]', ADMIN_PW); await a.click('button:has-text("Sign in")');
  await a.waitForURL(ADMIN + '/'); await a.waitForLoadState('networkidle');
  check('admin signs in', await a.isVisible('h1:text-is("Overview")'));
  const active = Number((await a.textContent('.card:has-text("Active today") .text-2xl')).replace(/\D/g, ''));
  check('overview counts active users', active >= 1, String(active));
  check('daily chart drawn', (await a.$$('svg[role=img] rect[fill="var(--brand)"]')).length >= 1);
  await shot(a, '01-overview');

  await a.goto(ADMIN + '/features', { waitUntil: 'networkidle' });
  const feat = await a.textContent('main');
  check('features: meal estimate, coach, log meal', /Meal estimate \(AI\)/.test(feat) && /Coach chat/.test(feat) && /Log a meal/.test(feat));
  check('features: portion button and screens', /Portion button/.test(feat) && /\/calendar/.test(feat));
  await shot(a, '02-features');

  await a.goto(ADMIN + '/retention', { waitUntil: 'networkidle' });
  check('funnel and cohorts', await a.isVisible('text=Logged a meal') && (await a.$$('table.data')).length === 2);
  await shot(a, '03-retention');

  await a.goto(ADMIN + `/text?q=${tag}`, { waitUntil: 'networkidle' });
  const row = await a.textContent('table.data tbody');
  check('typed text is visible', row.includes(tag), row.slice(0, 80));
  check('phone number removed', row.includes('[phone]') && !row.includes('98470'));
  await a.goto(ADMIN + '/text', { waitUntil: 'networkidle' });
  const all = await a.textContent('main');
  check('coach messages listed', all.includes('Is kappa ok for dinner?'));
  check('opted-out user hidden', !all.includes('secret opted out'));
  await shot(a, '04-text');

  await a.goto(ADMIN + `/text?q=${tag}`, { waitUntil: 'networkidle' });
  await a.click('table.data tbody a >> nth=0'); await a.waitForURL('**/users/**'); await a.waitForLoadState('networkidle');
  const detail = await a.textContent('main');
  check('user page: activity and text, no email', /Recent activity/.test(detail) && detail.includes(tag) && !/@example\.com/.test(detail), detail.replace(/\s+/g, ' ').slice(0, 300));
  await shot(a, '05-user');

  await a.goto(ADMIN + '/users?sort=joined', { waitUntil: 'networkidle' });
  const list = await a.textContent('main');
  check('users list has no emails', !/@example\.com/.test(list) && /u-/.test(list));
  check('opted-out user flagged', list.includes('analytics off'));

  await a.goto(ADMIN + '/audit', { waitUntil: 'networkidle' });
  const log = await a.textContent('main');
  check('audit log records sign-ins and views', /Signed in/.test(log) && /Viewed typed text/.test(log) && /Viewed a user/.test(log) && /Failed sign-in/.test(log));

  // Phone width works too
  const ph = await b.newContext({ ...devices['Pixel 7'] }); await ph.addCookies(await ac.cookies());
  const p = await ph.newPage(); await p.goto(ADMIN + '/', { waitUntil: 'networkidle' });
  check('admin works on a phone (no sideways scroll)', !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
  await shot(p, '06-phone');

  await a.click('button:has-text("Sign out")'); await a.waitForURL('**/login');
  check('sign out', true);

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await b.close();
  console.log(r.join('\n')); console.log(`\n${r.filter((x) => x.startsWith('PASS')).length}/${r.length} passed`);
})().catch((e) => { console.log(r.join('\n')); console.error(String(e).slice(0, 1500)); process.exit(1); });
