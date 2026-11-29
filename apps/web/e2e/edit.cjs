const { chromium, devices } = require('playwright');
const S = process.env.E2E_OUT || require('path').join(__dirname, 'out'); require('fs').mkdirSync(S, { recursive: true }); const BASE = 'http://localhost:3100'; const r = [];
const check = (n, ok, x = '') => r.push(`${ok ? 'PASS' : 'FAIL'}  ${n}${x ? '  ' + x : ''}`);
const SH = `${S}/shots-edit`; require('fs').mkdirSync(SH, { recursive: true });
const shot = (p, n, full = false) => p.screenshot({ path: `${SH}/${n}.png`, fullPage: full });
const noScroll = async (p, n) => check(`no sideways scroll (${n})`, !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
const closeBadge = async (p) => { for (let i = 0; i < 3 && await p.isVisible('[role=dialog][aria-label="New badge"]'); i++) { await p.tap('[role=dialog][aria-label="New badge"] button'); await p.waitForTimeout(300); } };
const go = async (p, path) => { await p.goto(BASE + path, { waitUntil: 'networkidle' }); await closeBadge(p); };
const PHOTO = require('path').join(__dirname, 'fixtures', 'meal.png');

async function newUser(b, name) {
  const ctx = await b.newContext({ ...devices['Pixel 7'], timezoneId: 'Asia/Kolkata' });
  const a = await ctx.newPage();
  await a.goto(BASE + '/signup', { waitUntil: 'networkidle' });
  await a.fill('input[type=email]', `${name.toLowerCase()}${Date.now()}@example.com`); await a.fill('input[autocomplete=new-password]', 'edit pass 11'); await a.fill('input[autocomplete=off]', 'invite123');
  await a.check('form input[type=checkbox]'); await a.tap('button:has-text("Create account")'); await a.waitForURL('**/onboarding', { timeout: 20000 }); await a.waitForLoadState('networkidle');
  await a.fill('[name=name]', name); await a.fill('[name=age]', '24'); await a.fill('[name=heightCm]', '165'); await a.fill('[name=weightKg]', '62');
  await a.tap('button:has-text("Next")'); await a.fill('[name=dailyBudget]', '350'); await a.tap('button:has-text("Next")'); await a.tap('button:has-text("Finish")');
  await a.waitForURL('**/dashboard'); await closeBadge(a);
  return a;
}

(async () => {
  const b = await chromium.launch();
  const a = await newUser(b, 'Nila');
  const errors = []; a.on('pageerror', e => errors.push(e.message));

  // Refreshed Today
  check('Today hero with ring and quick tiles', await a.isVisible('text=kcal left') && (await a.$$('nav[aria-label="Quick actions"] a')).length === 4);
  check('Today still has 4 meal "+" buttons', (await a.$$('a[aria-label^="Add "]')).length === 4);
  await shot(a, '01-today'); await noScroll(a, 'today');

  // 1. Edit BEFORE logging: quick add → editor
  await go(a, '/meals?slot=breakfast');
  await a.fill('[data-testid=food-search]', 'puttu'); await a.waitForTimeout(300);
  await a.tap('main li button:has-text("Puttu")'); await a.tap('main button:text-is("Add")');
  await a.waitForSelector('[data-testid=meal-editor]');
  await a.fill('input[aria-label="Item 1 name"]', 'Puttu (homemade)');
  await a.tap('button:has-text("+ Add an item")');
  await a.fill('input[aria-label="Item 2 name"]', 'Banana');
  await a.fill('input[aria-label="Banana kcal"]', '105');
  const total1 = await a.textContent('[data-testid=editor-total]');
  check('totals update as you edit', /kcal/.test(total1) && Number(total1.match(/^(\d+)/)?.[1]) > 105, total1.slice(0, 30));
  // Fix with words (re-estimate)
  await a.fill('[data-testid=correction]', 'it was 3 puttu, no ghee');
  await a.tap('button:text-is("Fix")');
  await a.waitForFunction(() => !document.querySelector('[data-testid=correction]')?.value, null, { timeout: 30000 });
  check('AI re-estimated after the correction (editable again)', (await a.$$('[data-testid=editor-items] li')).length >= 1);
  // Add a photo to a text/voice log
  await a.setInputFiles('[data-testid=editor-gallery]', PHOTO);
  await a.waitForSelector('[data-testid=editor-photo]');
  check('photo can be added before saving', true);
  await a.fill('input[aria-label=Cost]', '45');
  await shot(a, '02-editor', true); await noScroll(a, 'editor');
  await a.tap('[data-testid=editor-save]'); await a.waitForSelector('text=You can edit it any time below');
  check('logged with an edit hint', true);

  // 2. Edit AFTER logging from history
  await a.waitForSelector('[data-testid=history-meal]');
  check('history shows the meal photo', await a.isVisible('[data-testid=history-meal] img'));
  await shot(a, '03-history', true);
  await a.tap('[data-testid=history-meal] >> nth=0');
  await a.waitForSelector('[role=dialog][aria-label="Edit meal"]');
  await a.tap('[role=dialog] button[aria-pressed=false]:has-text("Lunch")');
  await a.fill('[role=dialog] input[aria-label="Meal name"]', 'Big puttu lunch');
  await a.fill('[role=dialog] input[aria-label=Cost]', '80');
  const firstKcal = '[role=dialog] [data-testid=editor-items] li >> nth=0 >> input[aria-label$=" kcal"]';
  await a.fill(firstKcal, '400');
  await shot(a, '04-edit-sheet');
  await a.tap('[role=dialog] [data-testid=editor-save]');
  await a.waitForSelector('text=Saved “Big puttu lunch”');
  await a.reload({ waitUntil: 'networkidle' });
  const row = await a.textContent('[data-testid=history-meal] >> nth=0');
  check('edits saved (name, meal, cost)', /Big puttu lunch/.test(row) && /Lunch/.test(row) && /₹80/.test(row), row);

  // 3. Add/replace photo after logging (voice/text log without photo)
  await a.fill('[data-testid=food-search]', 'appam'); await a.waitForTimeout(300);
  await a.tap('main li button:has-text("Appam") >> nth=0'); await a.tap('main button:text-is("Add")');
  await a.waitForSelector('[data-testid=add-photo]');
  await a.tap('[data-testid=editor-save]'); await a.waitForSelector('text=You can edit it any time below');
  await a.reload({ waitUntil: 'networkidle' });
  const noPhoto = a.locator('[data-testid=history-meal]', { hasText: 'Appam' }).first();
  check('meal logged without a photo', (await noPhoto.locator('img').count()) === 0);
  await noPhoto.tap();
  await a.waitForSelector('[role=dialog] [data-testid=add-photo]');
  await a.setInputFiles('[role=dialog] [data-testid=editor-gallery]', PHOTO);
  await a.waitForSelector('[role=dialog] [data-testid=editor-photo]');
  await a.tap('[role=dialog] [data-testid=editor-save]'); await a.waitForSelector('text=Saved “');
  await a.reload({ waitUntil: 'networkidle' });
  check('photo added after logging', (await a.locator('[data-testid=history-meal]', { hasText: 'Appam' }).first().locator('img').count()) === 1);

  // 4. Today → tap a logged meal → edit sheet opens
  await go(a, '/dashboard');
  await a.tap('[data-testid=today-meal] >> nth=0');
  await a.waitForSelector('[role=dialog][aria-label="Edit meal"]');
  check('tapping a meal on Today opens the editor', true);

  // 5. Delete
  const before = (await a.$$('[data-testid=history-meal]')).length;
  await a.tap('[role=dialog] button:has-text("Delete this meal")'); await a.tap('[role=dialog] button:text-is("Delete")');
  await a.waitForSelector('text=Deleted “');
  await a.waitForTimeout(800);
  check('meal deleted', (await a.$$('[data-testid=history-meal]')).length === before - 1);

  // 6. Someone else can't touch my meals
  const mealId = await a.evaluate(async () => (await (await fetch('/api/account/export')).json()).meals[0].id);
  const other = await newUser(b, 'Raju');
  const status = await other.evaluate(async (id) => [
    (await fetch(`/api/meals/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{"title":"hacked"}' })).status,
    (await fetch(`/api/meals/${id}`, { method: 'DELETE' })).status,
  ], mealId);
  check("other users get 404 on my meals", status[0] === 404 && status[1] === 404, String(status));

  // 7. Other meal times + portions + split bill
  await go(a, '/meals?slot=mid_morning');
  check('mid-morning offered as a meal time', await a.isVisible('main button:has-text("Mid-morning")'));
  await a.fill('[data-testid=food-search]', 'appam'); await a.waitForTimeout(300);
  await a.tap('main li button:has-text("Appam") >> nth=0'); await a.tap('main button:text-is("Add")');
  await a.waitForSelector('[data-testid=portion-presets]');
  const kcalOf = async () => Number((await a.textContent('[data-testid=editor-total]')).match(/(\d+)/)?.[1]);
  const full = await kcalOf();
  await a.tap('[data-testid=portion-presets] button:text-is("½")');
  const half = await kcalOf();
  check('½ portion halves the meal', Math.abs(half - full / 2) <= 1, `${full} → ${half}`);
  await a.fill('[aria-label=Cost]', '120');
  await a.fill('[data-testid=correction]', 'shared with 1 friend'); await a.tap('button:text-is("Fix")');
  await a.waitForTimeout(300);
  const shared = await kcalOf(); const cost = await a.inputValue('[aria-label=Cost]');
  check('"shared with 1" applied instantly, cost halved', Math.abs(shared - half / 2) <= 1 && cost === '60', `${half} → ${shared}, cost ${cost}`);
  await a.fill('[aria-label="People sharing the bill"]', '3'); await a.tap('[data-testid=split-cost] button:has-text("My share")');
  check('split the bill', (await a.inputValue('[aria-label=Cost]')) === '20');
  await a.tap('[data-testid=editor-save]'); await a.waitForSelector('text=You can edit it any time below');
  await go(a, '/dashboard');
  check('Today shows the mid-morning meal', await a.isVisible('main li:has-text("Mid-morning")') && await a.isVisible('[data-testid=other-meal-time]'));
  await shot(a, '08-mid-morning', true);

  // Look of other screens
  for (const [path, name] of [['/plan', '05-plan'], ['/companion', '06-coach'], ['/progress', '07-progress']]) { await go(a, path); await shot(a, name); await noScroll(a, path); }

  // 8. Log out from the account menu, on any screen
  await go(a, '/progress');
  await a.tap('[data-testid=account-menu]');
  check('account menu: profile, privacy, log out', await a.isVisible('[role=menu] >> text=Profile') && await a.isVisible('[role=menu] >> text=Privacy') && await a.isVisible('[data-testid=menu-logout]'));
  await shot(a, '09-account-menu');
  await a.tap('[data-testid=menu-logout]'); await a.waitForURL('**/login');
  await a.goto(BASE + '/dashboard', { waitUntil: 'networkidle' });
  check('logged out (dashboard needs login again)', a.url().includes('/login'));

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await b.close();
  console.log(r.join('\n')); console.log(`\n${r.filter((x) => x.startsWith('PASS')).length}/${r.length} passed`);
})().catch((e) => { console.log(r.join('\n')); console.error(String(e).slice(0, 1500)); process.exit(1); });
