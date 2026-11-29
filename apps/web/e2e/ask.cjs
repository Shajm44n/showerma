// "Help me pick" from photos of menus, food or delivery-app screenshots (phone, Pixel 7).
const { chromium, devices } = require('playwright');
const path = require('path');
const fs = require('fs');
const S = process.env.E2E_OUT || path.join(__dirname, 'out'); fs.mkdirSync(S, { recursive: true });
const BASE = 'http://localhost:3100'; const r = [];
const check = (n, ok, x = '') => r.push(`${ok ? 'PASS' : 'FAIL'}  ${n}${x ? '  ' + x : ''}`);
const SH = path.join(S, 'shots-ask'); fs.mkdirSync(SH, { recursive: true });
const shot = (p, n, full = false) => p.screenshot({ path: path.join(SH, `${n}.png`), fullPage: full });
const noScroll = async (p, n) => check(`no sideways scroll (${n})`, !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
const closeBadge = async (p) => { for (let i = 0; i < 3 && await p.isVisible('[role=dialog][aria-label="New badge"]'); i++) { await p.tap('[role=dialog][aria-label="New badge"] button'); await p.waitForTimeout(300); } };
const go = async (p, u) => { await p.goto(BASE + u, { waitUntil: 'networkidle' }); await closeBadge(p); };

(async () => {
  const b = await chromium.launch();
  // A big, detailed "phone photo" (2400×1800 PNG) to prove photos are shrunk before upload.
  const big = path.join(S, 'big-photo.png');
  {
    const pg = await b.newPage({ viewport: { width: 2400, height: 1800 } });
    await pg.setContent('<canvas id="c" width="2400" height="1800"></canvas>');
    await pg.evaluate(() => {
      const x = document.getElementById('c').getContext('2d');
      for (let i = 0; i < 60000; i++) { x.fillStyle = 'hsl(' + Math.random() * 360 + ',70%,50%)'; x.fillRect(Math.random() * 2400, Math.random() * 1800, 12, 12); }
    });
    await pg.screenshot({ path: big });
    await pg.close();
  }
  const bigSize = fs.statSync(big).size;

  const ctx = await b.newContext({ ...devices['Pixel 7'], timezoneId: 'Asia/Kolkata' });
  const a = await ctx.newPage();
  const errors = []; a.on('pageerror', (e) => errors.push(e.message));
  await a.goto(BASE + '/signup', { waitUntil: 'networkidle' });
  await a.fill('input[type=email]', `ask${Date.now()}@example.com`); await a.fill('input[autocomplete=new-password]', 'ask pass 111'); await a.fill('input[autocomplete=off]', 'invite123');
  await a.check('form input[type=checkbox]'); await a.tap('button:has-text("Create account")'); await a.waitForURL('**/onboarding', { timeout: 20000 }); await a.waitForLoadState('networkidle');
  await a.fill('[name=name]', 'Rahul'); await a.fill('[name=age]', '29'); await a.fill('[name=heightCm]', '172'); await a.fill('[name=weightKg]', '80');
  await a.tap('button:has-text("Next")'); await a.fill('[name=dailyBudget]', '400'); await a.fill('[name=allergies]', 'peanut'); await a.tap('button:has-text("Next")'); await a.tap('button:has-text("Finish")');
  await a.waitForURL('**/dashboard'); await closeBadge(a);

  // Entry points
  check('Help me pick on Today', await a.isVisible('[data-testid=today-ask]'));
  await go(a, '/meals'); check('Help me pick on the Log screen', await a.isVisible('[data-testid=log-ask]'));
  await go(a, '/delivery'); check('Help me pick on Order food', await a.isVisible('[data-testid=delivery-ask]'));
  await go(a, '/companion'); check('Help me pick from the coach', await a.isVisible('[data-testid=coach-ask]'));

  await go(a, '/dashboard'); await a.tap('[data-testid=today-ask]'); await a.waitForURL('**/ask'); await a.waitForLoadState('networkidle');
  check('needs a photo before asking', await a.isDisabled('[data-testid=ask-go]'));
  await a.tap('[role=group][aria-label=Meal] button:has-text("Lunch")');
  await a.setInputFiles('[data-testid=ask-gallery]', [big, path.join(__dirname, 'fixtures', 'meal.png')]);
  await a.waitForFunction(() => document.querySelectorAll('[data-testid=ask-photos] img').length === 2);
  check('two photos added with previews', true);
  await a.setInputFiles('[data-testid=ask-gallery]', [big, big, big]);
  await a.waitForTimeout(800);
  check('limited to 4 photos', (await a.$$('[data-testid=ask-photos] img')).length === 4 && /Up to 4 photos/.test(await a.textContent('main')));
  await a.tap('[aria-label="Remove photo 4"]'); await a.tap('[aria-label="Remove photo 3"]');
  await a.tap('button.chip:has-text("Under ₹200")');
  check('quick question chip fills the box', (await a.inputValue('input[aria-label=Question]')) === 'Under ₹200');
  await shot(a, '01-ask'); await noScroll(a, 'ask');

  let uploaded = 0;
  // Record the size of the photos the page actually uploads.
  await a.evaluate(() => {
    const orig = window.fetch;
    window.fetch = (url, init) => {
      if (String(url).endsWith('/api/advice') && init && init.body instanceof FormData) {
        window.__uploadBytes = [...init.body.getAll('photos')].reduce((s, f) => s + (f.size || 0), 0);
      }
      return orig(url, init);
    };
  });
  await a.tap('[data-testid=ask-go]');
  await a.waitForSelector('[data-testid=ask-result]', { timeout: 60000 });
  uploaded = await a.evaluate(() => window.__uploadBytes || 0);
  check('big photo shrunk before upload', uploaded > 0 && uploaded < bigSize && uploaded < 1500000, `${Math.round(bigSize / 1024)} KB photo -> ${Math.round(uploaded / 1024)} KB request`);
  const pick = await a.textContent('[data-testid=ask-pick]');
  check("one clear pick for lunch, with this meal's share", /My pick for your lunch/.test(pick) && /≤ \d+ kcal · ₹\d+/.test(pick), pick.slice(0, 120));
  check('question passed to the AI', /Under ₹200/.test(pick));
  const verdicts = await a.$$eval('[data-testid=ask-option]', (e) => e.map((x) => [x.querySelector('.font-bold').textContent, x.dataset.verdict]));
  check('options ranked best first', verdicts[0][1] === 'best', JSON.stringify(verdicts));
  const peanut = verdicts.find(([n]) => /Peanut/.test(n));
  check('allergen dish never recommended', Boolean(peanut) && peanut[1] === 'skip' && /Contains peanut/.test(await a.textContent('[data-testid=ask-option]:has-text("Peanut")')));
  check('too-big dish flagged for this meal', /Too big for this meal/.test(await a.textContent('[data-testid=ask-option]:has-text("biryani")')));
  check('tweaks shown', /skip the papadam/i.test(await a.textContent('[data-testid=ask-result]')));
  await shot(a, '02-result', true); await noScroll(a, 'result');

  await a.tap('[data-testid=ask-log-best]');
  await a.waitForSelector('text=Logged “');
  check('pick logged with an adjust link', await a.isVisible('a:has-text("Adjust it")'));
  await go(a, '/dashboard');
  check('logged pick shows on Today under lunch', /Fish curry meals/.test(await a.textContent('li:has-text("Lunch")')));

  const none = await a.evaluate(async () => (await fetch('/api/advice', { method: 'POST', body: new FormData() })).status);
  check('API refuses without photos', none === 400, String(none));
  const pdf = await a.evaluate(async () => { const f = new FormData(); f.append('photos', new Blob(['%PDF'], { type: 'application/pdf' }), 'x.pdf'); return (await fetch('/api/advice', { method: 'POST', body: f })).status; });
  check('API accepts images only', pdf === 400, String(pdf));

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await b.close();
  console.log(r.join('\n')); console.log(`\n${r.filter((x) => x.startsWith('PASS')).length}/${r.length} passed`);
})().catch((e) => { console.log(r.join('\n')); console.error(String(e).slice(0, 1500)); process.exit(1); });
