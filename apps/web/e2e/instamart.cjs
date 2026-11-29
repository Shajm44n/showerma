const { chromium, devices } = require('playwright');
const fs = require('fs');
const S = process.env.E2E_OUT || require('path').join(__dirname, 'out'); require('fs').mkdirSync(S, { recursive: true }); const BASE = 'http://localhost:3100'; const r = [];
const LOG = `${S}/instamart-calls.log`;
const check = (n, ok, x = '') => r.push(`${ok ? 'PASS' : 'FAIL'}  ${n}${x ? '  ' + x : ''}`);
const SH = `${S}/shots-instamart`; fs.mkdirSync(SH, { recursive: true });
const shot = (p, n) => p.screenshot({ path: `${SH}/${n}.png`, fullPage: true });
const noScroll = async (p, n) => check(`no sideways scroll (${n})`, !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
const closeBadge = async (p) => { for (let i = 0; i < 3 && await p.isVisible('[role=dialog]'); i++) { await p.tap('[role=dialog] button'); await p.waitForTimeout(300); } };
const go = async (p, path) => { await p.goto(BASE + path, { waitUntil: 'networkidle' }); await closeBadge(p); };
const calls = () => fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];

(async () => {
  const b = await chromium.launch();
  const a = await (await b.newContext({ ...devices['Pixel 7'], timezoneId: 'Asia/Kolkata' })).newPage();
  const errors = []; a.on('pageerror', e => errors.push(e.message));
  await a.goto(BASE + '/signup', { waitUntil: 'networkidle' });
  await a.fill('input[type=email]', `im${Date.now()}@example.com`); await a.fill('input[autocomplete=new-password]', 'insta pass 11'); await a.fill('input[autocomplete=off]', 'invite123');
  await a.check('form input[type=checkbox]'); await a.tap('button:has-text("Create account")'); await a.waitForURL('**/onboarding', { timeout: 20000 }); await a.waitForLoadState('networkidle');
  await a.fill('[name=name]', 'Anil'); await a.fill('[name=age]', '50'); await a.fill('[name=heightCm]', '170'); await a.fill('[name=weightKg]', '82');
  await a.tap('button:has-text("Next")'); await a.fill('[name=dailyBudget]', '300'); await a.fill('[name=allergies]', 'peanut'); await a.tap('button:has-text("Next")'); await a.tap('button:has-text("Finish")');
  await a.waitForURL('**/dashboard'); await closeBadge(a);
  await go(a, '/plan'); await a.tap('button:has-text("Create my plan")'); await a.waitForSelector('[data-testid=grocery-link]', { timeout: 30000 });
  await go(a, '/plan/grocery'); await a.tap('button:has-text("Make my grocery list")'); await a.waitForSelector('[data-testid=grocery-item]', { timeout: 30000 });
  await a.tap('[aria-label="I already have Coconut oil"]'); await a.waitForTimeout(600);

  // Connected (auth disabled in the test environment): panel with addresses
  await go(a, '/plan/grocery');
  await a.waitForSelector('[data-testid=instamart-panel]');
  await a.waitForSelector('select[aria-label="Delivery address"] option', { state: 'attached' });
  check('saved Instamart addresses listed', /Home · Kakkanad/.test(await a.textContent('select[aria-label="Delivery address"]')));
  await a.selectOption('select[aria-label="Delivery address"]', 'addr-office');

  await a.tap('button:has-text("Find my list on Instamart")');
  await a.waitForSelector('[data-testid=instamart-match]', { timeout: 60000 });
  const rows = await a.$$('[data-testid=instamart-match]');
  check('every item still to buy is listed for review', rows.length === 9, String(rows.length));
  check('pantry item (coconut oil) not searched', !calls().some((c) => c.tool === 'search_products' && /oil/i.test(c.args.query)));
  check('search used the chosen address', calls().filter((c) => c.tool === 'search_products').every((c) => c.args.addressId === 'addr-office'));
  const rice = await a.$eval('select[aria-label="Product for Matta rice"]', (s) => s.value);
  check('AI picked a real product for matta rice (cheapest in demo)', rice === 'v-rice-1', rice);
  const coconutOpts = await a.$$eval('select[aria-label="Product for Coconut"] option', (o) => o.map((x) => x.textContent));
  check('alcohol never offered', !coconutOpts.some((o) => /Beer/.test(o)));
  check('allergen product marked', coconutOpts.some((o) => /Peanut Chikki.*allergen/.test(o)));
  const coconutPick = await a.$eval('select[aria-label="Product for Coconut"]', (s) => s.value);
  check('allergen product not auto-chosen', coconutPick !== 'v-chikki', coconutPick);
  const veg = await a.textContent('[data-testid=instamart-match]:has-text("Cabbage")');
  check('item not found is explained and skipped', /Not found on Instamart/.test(veg));
  await shot(a, '01-review'); await noScroll(a, 'review');

  // Edit: more packs of rice; switch to 5 kg; skip eggs
  await a.selectOption('select[aria-label="Product for Matta rice"]', 'v-rice-5');
  await a.tap('[data-testid=instamart-match]:has-text("Matta rice") button[aria-label="More packs"]');
  await a.selectOption('select[aria-label="Product for Eggs"]', '');
  const summary = await a.textContent('[data-testid=instamart-summary]');
  check('summary updates after edits', /items/.test(summary) && summary.includes('₹'), summary.slice(0, 80));
  check('over weekly budget warning shown when needed', summary.includes('weekly food budget') === /more than your weekly/.test(summary));
  const addBtn = 'button:has-text("items to my Instamart cart")';
  check('cannot add until the user confirms', await a.isDisabled(addBtn));
  await a.check('[data-testid=instamart-panel] input[type=checkbox]');
  await a.tap(addBtn);
  await a.waitForSelector('[data-testid=instamart-done]', { timeout: 30000 });
  check('success says the user places the order in the app', /place your order/.test(await a.textContent('[data-testid=instamart-done]')));
  await shot(a, '02-added');

  const log = calls();
  const update = log.filter((c) => c.tool === 'update_cart').pop();
  check('cart read before writing (update_cart replaces the cart)', log.findIndex((c) => c.tool === 'get_cart') < log.findIndex((c) => c.tool === 'update_cart'));
  check("user's existing cart item kept", update.args.items.some((i) => i.spinId === 'v-coffee' && i.quantity === 1));
  check('rice 5 kg × 2 sent', update.args.items.some((i) => i.spinId === 'v-rice-5' && i.quantity === 2));
  check('skipped eggs not added', !update.args.items.some((i) => i.spinId === 'v-eggs'));
  check('address passed to update_cart', update.args.selectedAddressId === 'addr-office');
  check('checkout / clear_cart NEVER called', !log.some((c) => c.tool === 'checkout' || c.tool === 'clear_cart'));

  // Server-side guards
  const noConfirm = await a.evaluate(async () => (await fetch('/api/grocery/instamart/cart', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ lines: [{ id: 'v-eggs', name: 'Eggs', quantity: 1, price: 92 }] }) })).status);
  check('API refuses without confirmation', noConfirm === 400, String(noConfirm));
  const beer = await a.evaluate(async () => (await fetch('/api/grocery/instamart/cart', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirmed: true, lines: [{ id: 'v-beer', name: 'Coconut Beer Craft', quantity: 1, price: 15 }] }) })).status);
  check('API refuses alcohol', beer === 400, String(beer));
  const noCheckoutRoute = await a.evaluate(async () => (await fetch('/api/grocery/instamart/checkout', { method: 'POST' })).status);
  check('there is no checkout endpoint', noCheckoutRoute === 404, String(noCheckoutRoute));

  // Real prices remembered on the list
  await a.reload({ waitUntil: 'networkidle' });
  const found = await a.$$eval('[data-testid=found-price]', (e) => e.map((x) => x.textContent));
  check('Instamart prices shown on the grocery list', found.some((f) => /Swiggy Instamart: Double Horse Matta Rice/.test(f)));
  const audit = await a.evaluate(async () => (await (await fetch('/api/account/export')).json()));
  check('cart change recorded for the user', Array.isArray(audit.cartActions) && audit.cartActions.length === 1);

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await b.close();
  console.log(r.join('\n')); console.log(`\n${r.filter((x) => x.startsWith('PASS')).length}/${r.length} passed`);
})().catch((e) => { console.log(r.join('\n')); console.error(String(e).slice(0, 1500)); process.exit(1); });
