const { chromium, devices } = require('playwright');
const S = process.env.E2E_OUT || require('path').join(__dirname, 'out'); require('fs').mkdirSync(S, { recursive: true }); const BASE = 'http://localhost:3100'; const r = [];
const check = (n, ok, x = '') => r.push(`${ok ? 'PASS' : 'FAIL'}  ${n}${x ? '  ' + x : ''}`);
const SH = `${S}/shots-cook`; require('fs').mkdirSync(SH, { recursive: true });
const shot = (p, n) => p.screenshot({ path: `${SH}/${n}.png`, fullPage: true });
const noScroll = async (p, n) => check(`no sideways scroll (${n})`, !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
const closeBadge = async (p) => { for (let i = 0; i < 3 && await p.isVisible('[role=dialog]'); i++) { await p.tap('[role=dialog] button'); await p.waitForTimeout(300); } };
const go = async (p, path) => { await p.goto(BASE + path, { waitUntil: 'networkidle' }); await closeBadge(p); };

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'], timezoneId: 'Asia/Kolkata' }); const a = await ctx.newPage();
  const errors = []; a.on('pageerror', e => errors.push(e.message));
  await a.goto(BASE + '/signup', { waitUntil: 'networkidle' });
  await a.fill('input[type=email]', `cook${Date.now()}@example.com`); await a.fill('input[autocomplete=new-password]', 'cook pass 11'); await a.fill('input[autocomplete=off]', 'invite123');
  await a.check('form input[type=checkbox]'); await a.tap('button:has-text("Create account")'); await a.waitForURL('**/onboarding', { timeout: 20000 }); await a.waitForLoadState('networkidle');
  await a.fill('[name=name]', 'Lakshmi'); await a.fill('[name=age]', '45'); await a.fill('[name=heightCm]', '155'); await a.fill('[name=weightKg]', '70');
  await a.tap('button:has-text("Next")'); await a.fill('[name=dailyBudget]', '350'); await a.tap('button:has-text("Next")'); await a.tap('button:has-text("Finish")');
  await a.waitForURL('**/dashboard'); await closeBadge(a);

  await go(a, '/recipes');
  check('recipes asks for a plan first', /Create a meal plan first/.test(await a.textContent('main')));
  await go(a, '/plan'); await a.tap('button:has-text("Create my plan")'); await a.waitForSelector('[data-testid=plan-cook]', { timeout: 30000 });
  const dish = (await a.textContent('main article h3')).trim();
  await a.tap('[data-testid=plan-cook] >> nth=0'); await a.waitForURL('**/recipes/cook?**');
  await a.waitForSelector('[data-testid=ingredients]', { timeout: 30000 });
  check('recipe generated for the planned dish', (await a.textContent('main h1')).includes(dish), dish);
  check('recipe shows healthy swaps and per-serving kcal', /healthier/.test(await a.textContent('main')) && /kcal/.test(await a.textContent('main')));
  await shot(a, '01-recipe'); await noScroll(a, 'recipe');
  await a.tap('[data-testid=ingredients] input >> nth=0');
  check('ingredient can be ticked off', await a.isChecked('[data-testid=ingredients] input >> nth=0'));
  await a.tap('button:has-text("Start cooking")'); await a.waitForSelector('[data-testid=cook-step]');
  check('cook mode step 1', /Step 1 of/.test(await a.textContent('[data-testid=cook-step]')));
  await a.tap('button:has-text("Next")');
  check('timer shown on a timed step', await a.isVisible('[data-testid=timer]'));
  await a.tap('[data-testid=timer]'); await a.waitForTimeout(1300);
  check('timer counts down', /\d+:\d{2}/.test(await a.textContent('[data-testid=timer]')));
  check('step text visible at top', await a.evaluate(() => scrollY === 0)); await a.screenshot({ path: SH + '/02-cook-step.png' }); await noScroll(a, 'cook step');
  await a.tap('button:has-text("Exit")');
  await a.tap('button:has-text("I cooked it")'); await a.waitForSelector('text=Logged 1 serving');
  await a.reload({ waitUntil: 'networkidle' });
  check('cached recipe loads instantly on revisit', await a.isVisible('[data-testid=ingredients]'));
  await go(a, '/dashboard');
  check('"I cooked it" logs the meal on Today', (await a.textContent('main')).includes(dish));
  await go(a, '/recipes');
  check("recipes page lists the day's dishes", (await a.$$('[data-testid=cook-link]')).length === 4);
  check('recipes page shows saved recipe', /Your recipes/.test(await a.textContent('main')));
  await shot(a, '03-recipes');

  // Grocery: pantry
  await go(a, '/plan/grocery'); await a.tap('button:has-text("Make my grocery list")'); await a.waitForSelector('[data-testid=grocery-item]', { timeout: 30000 });
  const totalText = async () => (await a.textContent('[data-testid=grocery-total]')).match(/₹\s?([\d,]+)/)[1].replace(/,/g, '');
  const t0 = Number(await totalText());
  await a.tap('[aria-label="I already have Coconut oil"]'); await a.waitForTimeout(800);
  const t1 = Number(await totalText());
  check('ticking "already have" lowers the total', t1 === t0 - 120, `${t0} -> ${t1}`);
  await a.reload({ waitUntil: 'networkidle' });
  check('pantry remembered after reload', await a.getAttribute('[data-testid=grocery-item]:has-text("Coconut oil")', 'data-have') === 'true');

  // Shops + WhatsApp
  await a.fill('input[placeholder="e.g. Ravi Stores"]', 'Ayala Fish Stall'); await a.fill('input[type=tel]', '98470 12345'); await a.selectOption('#buy form select', 'fish');
  await a.tap('button:has-text("Save shop")'); await a.waitForSelector('[data-testid=shop]');
  let href = decodeURIComponent(await a.getAttribute('[data-testid=shop-whatsapp]', 'href'));
  check('shop WhatsApp link goes to the shop number', href.startsWith('https://wa.me/919847012345?text='));
  check('fish shop gets only fish/eggs', /Sardine|Eggs/.test(href) && !/Matta rice/.test(href));
  await a.tap('button[aria-pressed=false]:has-text("മലയാളം")');
  href = decodeURIComponent(await a.getAttribute('[data-testid=shop-whatsapp]', 'href'));
  check('message switches to Malayalam', href.includes('നമസ്കാരം'));
  const whole = decodeURIComponent(await a.getAttribute('[data-testid=share-whole-list]', 'href'));
  check('whole list share excludes pantry items', whole.includes('Matta rice') && !whole.includes('Coconut oil'));
  const bad = await a.evaluate(async () => (await fetch('/api/shops', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'X', phone: '12345', kind: 'kirana' }) })).status);
  check('invalid shop number rejected', bad === 400, String(bad));

  // Store links + Claude
  await a.tap('[data-testid=grocery-item]:has-text("Kadala") summary');
  const links = await a.$$eval('[data-testid=grocery-item]:has-text("Kadala") details a', (as) => as.map((x) => x.href));
  check('store search links for 4 stores', links.length === 4 && links.some((l) => l.includes('blinkit.com/s/?q=black%20chana')), links.join(' '));
  const claude = decodeURIComponent((await a.getAttribute('a:has-text("Price my list on Instamart")', 'href')) || '');
  check('Claude prompt lists items, not pantry, and says no checkout', claude.includes('Matta rice') && !claude.includes('Coconut oil') && /Don't place an order/.test(claude));
  await shot(a, '04-grocery'); await noScroll(a, 'grocery');

  // Claude tools over MCP (connector key)
  const { key } = await a.evaluate(async () => (await fetch('/api/connector/keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"label":"Claude"}' })).json());
  const rpc = async (id, method, params) => {
    const res = await fetch(BASE + '/api/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${key}` }, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }) });
    return res.json();
  };
  await rpc(0, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
  const tools = (await rpc(1, 'tools/list', {})).result.tools;
  check('MCP lists grocery tools', tools.some((t) => t.name === 'get_grocery_list') && tools.some((t) => t.name === 'save_grocery_prices'));
  const gl = JSON.parse((await rpc(2, 'tools/call', { name: 'get_grocery_list', arguments: {} })).result.content[0].text);
  check('get_grocery_list leaves out pantry items', gl.items.some((i) => i.name === 'Matta rice') && !gl.items.some((i) => i.name === 'Coconut oil') && gl.weeklyBudget === 2450);
  const sv = JSON.parse((await rpc(3, 'tools/call', { name: 'save_grocery_prices', arguments: { source: 'Swiggy Instamart', items: [{ item: 'Matta rice', product: 'Double Horse Matta Rice 3 kg', price: 165 }, { item: 'black chana', product: 'Tata Sampann Kala Chana 500 g', price: 62 }, { item: 'Dragon fruit', product: 'x', price: 1 }] } })).result.content[0].text);
  check('save_grocery_prices matches items and reports unmatched', sv.saved === 2 && sv.unmatched.includes('Dragon fruit'), JSON.stringify(sv));
  await a.reload({ waitUntil: 'networkidle' });
  const found = await a.$$eval('[data-testid=found-price]', (e) => e.map((x) => x.textContent));
  check('real Instamart products shown on the list', found.some((f) => f.includes('Double Horse')) && found.some((f) => f.includes('Kala Chana')));
  check('total uses real prices', Number(await totalText()) === t1 - 180 + 165 - 55 + 62, await totalText());
  await shot(a, '05-grocery-prices');

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await b.close();
  console.log(r.join('\n')); console.log(`\n${r.filter((x) => x.startsWith('PASS')).length}/${r.length} passed`);
})().catch((e) => { console.log(r.join('\n')); console.error(String(e).slice(0, 1500)); process.exit(1); });
