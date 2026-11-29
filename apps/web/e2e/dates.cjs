const { chromium, devices } = require('playwright');
const S = process.env.E2E_OUT || require('path').join(__dirname, 'out'); require('fs').mkdirSync(S, { recursive: true }); const BASE = 'http://localhost:3100'; const r = [];
const check = (n, ok, x = '') => r.push(`${ok ? 'PASS' : 'FAIL'}  ${n}${x ? '  ' + x : ''}`);
const SH = `${S}/shots-dates`; require('fs').mkdirSync(SH, { recursive: true });
const shot = (p, n, full = false) => p.screenshot({ path: `${SH}/${n}.png`, fullPage: full });
const noScroll = async (p, n) => check(`no sideways scroll (${n})`, !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
const closeBadge = async (p) => { for (let i = 0; i < 3 && await p.isVisible('[role=dialog][aria-label="New badge"]'); i++) { await p.tap('[role=dialog][aria-label="New badge"] button'); await p.waitForTimeout(300); } };
const go = async (p, path) => { await p.goto(BASE + path, { waitUntil: 'networkidle' }); await closeBadge(p); };

// A time zone where it is currently between midnight and 3 am (to reproduce "logged last night's dinner after 12").
function lateNightZone() {
  for (let n = -14; n <= 12; n++) {
    const tz = n === 0 ? 'Etc/GMT' : `Etc/GMT${n > 0 ? '+' : ''}${n}`;
    const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', hour12: false }).format(new Date())) % 24;
    if (h >= 0 && h <= 2) return tz;
  }
}
const dayIn = (d, tz) => new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);

(async () => {
  const tz = lateNightZone();
  const today = dayIn(new Date(), tz);
  const yesterday = dayIn(new Date(Date.now() - 86400000), tz);
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'], timezoneId: tz });
  const a = await ctx.newPage();
  const errors = []; a.on('pageerror', e => errors.push(e.message));

  // Production look: no dev badge, no demo banner, our icon, security headers, friendly 404
  const res = await a.goto(BASE + '/login', { waitUntil: 'networkidle' });
  const h = res.headers();
  check('security headers set', h['x-content-type-options'] === 'nosniff' && h['x-frame-options'] === 'DENY' && /microphone=\(self\)/.test(h['permissions-policy'] || '') && !h['x-powered-by']);
  check('FitEat icon (no default/Next icon)', await a.$('link[rel=icon][href*="icon"]') !== null);

  await a.goto(BASE + '/signup', { waitUntil: 'networkidle' });
  await a.fill('input[type=email]', `date${Date.now()}@example.com`); await a.fill('input[autocomplete=new-password]', 'date pass 11'); await a.fill('input[autocomplete=off]', 'invite123');
  await a.check('form input[type=checkbox]'); await a.tap('button:has-text("Create account")'); await a.waitForURL('**/onboarding', { timeout: 20000 }); await a.waitForLoadState('networkidle');
  const diets = await a.$$eval('[name=dietType] option', (o) => o.map((x) => x.textContent));
  check('no faith-based diet options', !diets.some((d) => /Halal|Kosher|Jain/.test(d)), diets.join(', '));
  await a.fill('[name=name]', 'Anu'); await a.fill('[name=age]', '27'); await a.fill('[name=heightCm]', '158'); await a.fill('[name=weightKg]', '60');
  await a.tap('button:has-text("Next")'); await a.fill('[name=dailyBudget]', '300'); await a.tap('button:has-text("Next")'); await a.tap('button:has-text("Finish")');
  await a.waitForURL('**/dashboard'); await closeBadge(a);
  const body = await a.textContent('body');
  check('no demo/developer banner', !/Demo mode|OPENROUTER|API_KEY/.test(body));
  check('no Next.js dev badge', !(await a.isVisible('[data-nextjs-dev-tools-button]')) && !(await a.isVisible('[aria-label="Open Next.js Dev Tools"]')));
  const nf = await a.goto(BASE + '/no-such-page', { waitUntil: 'networkidle' });
  check('friendly 404 page', nf.status() === 404 && /This plate is empty/.test(await a.textContent('body')));

  // 1. After midnight: dinner goes to yesterday
  await go(a, '/meals?slot=dinner');
  await a.fill('[data-testid=food-search]', 'chapati'); await a.waitForTimeout(300);
  await a.tap('main li button >> nth=0'); await a.tap('main button:text-is("Add")');
  await a.waitForSelector('[data-testid=log-day]');
  check('past midnight: dinner defaults to yesterday', await a.isVisible('[data-testid=late-night-note]') && (await a.getAttribute(`[data-testid=log-day] input[type=date]`, 'value')) === yesterday, `${tz} ${yesterday}`);
  await shot(a, '01-late-night');
  await a.tap('[data-testid=editor-save]'); await a.waitForSelector('text=You can edit it any time below');
  check('saved message names the day', /for \w{3}, \d+ \w{3}|for \w{3} \d+ \w{3}/.test(await a.textContent('main [role=status]')), await a.textContent('main [role=status]'));
  await go(a, '/dashboard');
  check("Today doesn't count last night's dinner", (await a.textContent('li:has-text("Dinner")')).includes('≤') && /0 kcal/.test(await a.textContent('main')));

  // Breakfast logged now stays on today; switching to Today works
  await go(a, '/meals?slot=breakfast');
  await a.fill('[data-testid=food-search]', 'idli'); await a.waitForTimeout(300);
  await a.tap('main li button >> nth=0'); await a.tap('main button:text-is("Add")');
  check('breakfast defaults to today, no note', !(await a.isVisible('[data-testid=late-night-note]')) && (await a.getAttribute('[data-testid=log-day] input[type=date]', 'value')) === today);
  await a.tap('[data-testid=editor-save]'); await a.waitForSelector('text=You can edit it any time below');

  // 2. Calendar
  await go(a, '/calendar');
  check('calendar shows this month', (await a.textContent('[data-testid=month-name]')).length > 4);
  const yStatus = await a.getAttribute(`[data-testid=day-${yesterday}]`, 'data-status');
  check("yesterday coloured (last night's dinner)", yStatus && yStatus !== 'none', yStatus || 'missing (month boundary?)');
  check('today partly logged', (await a.getAttribute(`[data-testid=day-${today}]`, 'data-status')) === 'partial');
  await shot(a, '02-calendar'); await noScroll(a, 'calendar');
  if (yStatus) {
    await a.tap(`[data-testid=day-${yesterday}]`); await a.waitForSelector('[data-testid=day-panel]');
    check('day panel lists that day\'s meals', (await a.$$('[data-testid=day-panel] [data-testid=history-meal]')).length === 1);
    await a.tap('[data-testid=day-panel] [data-testid=history-meal]'); await a.waitForSelector('[role=dialog][aria-label="Edit meal"]');
    check('meals can be edited from the calendar', true);
    await a.tap('[role=dialog] button[aria-label=Close]');
    await a.tap('[data-testid=log-for-day]'); await a.waitForURL(`**/meals?date=${yesterday}`);
    await a.fill('[data-testid=food-search]', 'banana'); await a.waitForTimeout(300);
    await a.tap('main li button >> nth=0'); await a.tap('main button:text-is("Add")');
    check('logging from a calendar day keeps that date', (await a.getAttribute('[data-testid=log-day] input[type=date]', 'value')) === yesterday);
    await a.tap('[data-testid=editor-save]'); await a.waitForSelector('text=You can edit it any time below');
    await go(a, `/calendar?day=${yesterday}&month=${yesterday.slice(0, 7)}`);
    check('day now has two meals', (await a.$$('[data-testid=day-panel] [data-testid=history-meal]')).length === 2);
    await shot(a, '03-day-panel', true);
  }
  check('calendar reachable from Today and Progress', await (async () => { await go(a, '/dashboard'); const t = await a.isVisible('[data-testid=today-calendar]'); await go(a, '/progress'); return t && (await a.isVisible('[data-testid=calendar-link]')); })());

  // 3. No religion in occasions; Swiggy hidden until approved
  await go(a, '/health');
  const occ = await a.$$eval('form select:near(:text("Occasion")) option', (o) => o.map((x) => x.textContent));
  check('occasions are religion-neutral', !occ.some((o) => /Onam|Vishu|Christmas|Ramadan|Eid|Iftar/.test(o)), occ.join(', '));
  await go(a, '/delivery');
  check('no Swiggy connect/whitelist text before approval', !/whitelist|needs Swiggy/i.test(await a.textContent('main')) && !(await a.isVisible('text=Connect Swiggy Food')));
  check('order page plans for one meal', /For this (breakfast|lunch|snack|dinner)/.test(await a.textContent('main')));
  const conn = await a.evaluate(async () => (await fetch('/api/delivery/swiggy/connect', { redirect: 'manual' })).status);
  check('Swiggy connect endpoint off before approval', conn === 404, String(conn));
  await go(a, '/groups');
  check('no church in groups text', !/church/i.test(await a.textContent('main')));

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await b.close();
  console.log(`timezone ${tz}, today ${today}`);
  console.log(r.join('\n')); console.log(`\n${r.filter((x) => x.startsWith('PASS')).length}/${r.length} passed`);
})().catch((e) => { console.log(r.join('\n')); console.error(String(e).slice(0, 1500)); process.exit(1); });
