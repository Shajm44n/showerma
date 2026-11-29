const { chromium, devices } = require('playwright');
const fs = require('fs');
const S = process.env.E2E_OUT || require('path').join(__dirname, 'out'); require('fs').mkdirSync(S, { recursive: true }); const BASE = 'http://localhost:3100'; const r = [];
const check = (n, ok, x = '') => r.push(`${ok ? 'PASS' : 'FAIL'}  ${n}${x ? '  ' + x : ''}`);
const SH = `${S}/shots-features`; fs.mkdirSync(SH, { recursive: true });
const shot = (p, n) => p.screenshot({ path: `${SH}/${n}.png`, fullPage: true });
const noScroll = async (p, n) => check(`no sideways scroll (${n})`, !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
const stamp = Date.now();
const emailA = `meera${stamp}@example.com`, emailB = `arun${stamp}@example.com`;
const tomorrow = new Date(Date.now() + 86400000 + 5.5 * 3600000).toISOString().slice(0, 10);

async function signup(p, email, pass) {
  await p.goto(BASE + '/signup', { waitUntil: 'networkidle' });
  await p.fill('input[type=email]', email); await p.fill('input[autocomplete=new-password]', pass); await p.fill('input[autocomplete=off]', 'invite123');
  return p.isDisabled('button:has-text("Create account")');
}
async function onboard(p, name, { ml = false, glp1 = false } = {}) {
  if (ml) await p.selectOption('[name=language]', 'ml');
  await p.fill('[name=name]', name); await p.fill('[name=age]', '52'); await p.fill('[name=heightCm]', '160'); await p.fill('[name=weightKg]', '78');
  await p.tap('button:has-text("Next")'); await p.fill('[name=dailyBudget]', '400');
  if (glp1) await p.check('[name=onGlp1]');
  await p.tap('button:has-text("Next")'); await p.fill('[name=targetWeightKg]', '68'); await p.tap('button:has-text("Finish")');
  await p.waitForURL('**/dashboard'); await p.waitForLoadState('networkidle');
  if (await p.isVisible('[role=dialog]')) await p.tap('[role=dialog] button');
}
const go = async (p, path) => { await p.goto(BASE + path, { waitUntil: 'networkidle' }); await closeBadge(p); };
const closeBadge = async (p) => { for (let i = 0; i < 3 && await p.isVisible('[role=dialog]'); i++) { await p.tap('[role=dialog] button'); await p.waitForTimeout(300); } };

(async () => {
  const b = await chromium.launch();
  const cA = await b.newContext({ ...devices['Pixel 7'], timezoneId: 'Asia/Kolkata' }); const a = await cA.newPage();
  const errors = []; a.on('pageerror', e => errors.push(e.message));

  // Signup needs consent
  check('signup disabled until consent ticked', await signup(a, emailA, 'meera pass 1'));
  await a.check('form input[type=checkbox]'); await a.tap('button:has-text("Create account")');
  await a.waitForURL('**/onboarding', { timeout: 20000 }); await a.waitForLoadState('networkidle');
  await onboard(a, 'Meera', { ml: true, glp1: true });
  let main = await a.textContent('main');
  check('Today in Malayalam (greeting)', main.includes('നമസ്കാരം'));
  check('tab bar in Malayalam', await a.isVisible('nav.fixed >> text=ഇന്ന്'));
  check('GLP-1 card on Today', await a.isVisible('[data-testid=glp1-card]'));
  check('exercise card on Today', await a.isVisible('[data-testid=exercise-card]'));
  await shot(a, '01-today-ml'); await noScroll(a, 'today ml');
  const target0 = Number((await a.textContent('main')).match(/ലക്ഷ്യം\s*(\d+)/)?.[1]);

  // Quick add a Kerala dish (no AI)
  await go(a, '/meals?slot=breakfast');
  await a.fill('[data-testid=food-search]', 'puttu'); await a.waitForTimeout(300);
  await shot(a, '02-quick-add-search');
  await a.tap('main li button:has-text("Puttu")');
  await a.tap('button[aria-label=More]');
  check('servings stepper works', (await a.textContent('[data-testid=servings]')).trim() === '1.5');
  await a.tap('main button:text-is("Add")');
  await a.waitForSelector('main button:has-text("ചേർക്കുക")'); await shot(a, '03-quick-add-review');
  await a.tap('main button:has-text("ചേർക്കുക")'); await a.waitForTimeout(1500);
  await go(a, '/dashboard');
  check('quick-added dish logged on Today', /പുട്ട്|Puttu/.test(await a.textContent('main')));

  // Exercise raises today's target
  await go(a, '/health');
  await a.selectOption('#activity select', 'brisk_walk'); await a.fill('#activity input[type=number]', '40');
  await a.tap('#activity button:text-is("Add")'); await a.waitForSelector('#activity li');
  check('activity listed with kcal', /kcal/.test(await a.textContent('#activity li')));
  await go(a, '/dashboard');
  const target1 = Number((await a.textContent('main')).match(/ലക്ഷ്യം\s*(\d+)/)?.[1]);
  check('exercise adds to calorie target', target1 > target0, `${target0} -> ${target1}`);

  // Feast mode
  await go(a, '/health');
  await a.selectOption('form select:near(:text("Occasion"))', 'feast'); await a.fill('input[type=date]', tomorrow);
  await a.tap('form:has(input[type=date]) button:text-is("Add")'); await a.waitForSelector('text=Sadya / big feast ·');
  await go(a, '/dashboard');
  check('feast card on Today (before the feast)', (await a.isVisible('[data-testid=occasion-card]')) && /Tomorrow/.test(await a.textContent('[data-testid=occasion-card]')));
  await shot(a, '04-today-cards');

  // Blood report -> re-test reminder + trends
  fs.writeFileSync(`${S}/report.pdf`, '%PDF-1.4\n%mock\n');
  await go(a, '/health');
  await a.setInputFiles('input[name=file]', `${S}/report.pdf`); await a.tap('button:has-text("Read report")');
  await a.waitForSelector('text=Values are correct, save'); await a.tap('text=Values are correct, save'); await a.waitForSelector('text=Saved.');
  await go(a, '/health');
  check('re-test reminder on Health', await a.isVisible('[data-testid=retest-card]'));
  check('re-test: 3 months because values out of range', /re-check every 3 months/.test(await a.textContent('[data-testid=retest-card]')));
  check('book a home test link', await a.isVisible('[data-testid=retest-card] a:has-text("Book a home test")'));
  check('lab trends table', await a.isVisible('text=Your results over time') && (await a.$$('table tbody tr')).length > 0);
  await shot(a, '05-health'); await noScroll(a, 'health');

  // Plan -> grocery list
  await go(a, '/plan');
  await a.tap('button:has-text("Create my plan")'); await a.waitForSelector('[data-testid=grocery-link]', { timeout: 30000 });
  await a.tap('[data-testid=grocery-link]'); await a.waitForURL('**/plan/grocery'); await a.waitForLoadState('networkidle');
  await a.tap('button:has-text("Make my grocery list")'); await a.waitForSelector('[data-testid=grocery-section]', { timeout: 30000 });
  check('grocery list grouped with total', (await a.$$('[data-testid=grocery-section]')).length >= 3 && /To buy:/.test(await a.textContent('main')));
  await shot(a, '06-grocery'); await noScroll(a, 'grocery');

  // Doctor report + share link
  await go(a, '/report');
  check('doctor report shows 7 days and labs', /Last 7 days/.test(await a.textContent('main')) && /HbA1c|LDL/.test(await a.textContent('main')));
  await a.tap('button:has-text("Share with my doctor")'); await a.waitForSelector('[data-testid=share-url]');
  const shareUrl = await a.inputValue('[data-testid=share-url]');
  await shot(a, '07-report'); await noScroll(a, 'report');
  const anon = await (await b.newContext({ ...devices['Pixel 7'] })).newPage();
  await anon.goto(shareUrl, { waitUntil: 'networkidle' });
  check('share link opens without login', await anon.isVisible('[data-testid=doctor-report]'));
  await shot(anon, '08-shared-report');
  await anon.goto(BASE + '/r/not-a-real-token', { waitUntil: 'networkidle' });
  check('bad token shows expired message', /expired or was turned off/.test(await anon.textContent('main')));
  await a.tap('button:has-text("Stop sharing")'); await a.waitForTimeout(800);
  await anon.goto(shareUrl, { waitUntil: 'networkidle' });
  check('stop sharing revokes the link', !(await anon.isVisible('[data-testid=doctor-report]')));

  // Family: A invites B
  await go(a, '/family');
  await a.fill('input[type=email]', emailB); await a.selectOption('form select', 'Son');
  await a.tap('button:has-text("Invite")'); await a.waitForSelector('[data-testid=join-url]');
  const joinUrl = await a.inputValue('[data-testid=join-url]');
  check('invite shows join link + WhatsApp', joinUrl.includes('/family/join?token=') && await a.isVisible('a:has-text("WhatsApp")'));
  check('invite listed as Invited', Boolean(await a.waitForSelector('span.chip:text-is("Invited")', { timeout: 5000 }).catch(() => null)));
  await shot(a, '09-family-invite');

  const cB = await b.newContext({ ...devices['Pixel 7'], timezoneId: 'Asia/Kolkata' }); const bp = await cB.newPage();
  await signup(bp, emailB, 'arun pass 22'); await bp.check('form input[type=checkbox]'); await bp.tap('button:has-text("Create account")');
  await bp.waitForURL('**/onboarding', { timeout: 20000 }); await bp.waitForLoadState('networkidle');
  await onboard(bp, 'Arun');
  check('English user sees English Today', /Hi Arun/.test(await bp.textContent('main')));
  await bp.goto(joinUrl, { waitUntil: 'networkidle' });
  check('join page names the inviter', /Meera/.test(await bp.textContent('main')));
  await bp.tap('button:has-text("Accept and follow")'); await bp.waitForURL('**/family'); await bp.waitForSelector('[data-testid=care-summary]');
  const care = await bp.textContent('[data-testid=care-summary]');
  check('carer sees summary (name, kcal, meals, weight)', /Meera/.test(care) && /kcal/.test(care) && /Meals logged/.test(care) && /kg/.test(care));
  check('carer does not see raw lab values', !/mg\/dL|%/.test(care));
  await bp.tap('button:has-text("Proud of you")'); await bp.waitForSelector('text=Sent!');
  await shot(bp, '10-family-carer'); await noScroll(bp, 'family');
  const reuse = await bp.evaluate(async (t) => (await fetch('/api/family/accept', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: t }) })).status, new URL(joinUrl).searchParams.get('token'));
  check('invite link cannot be reused', reuse === 400, String(reuse));
  const sneaky = await bp.evaluate(async () => (await fetch('/api/family/cheer', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ toUserId: 'someone-else', message: 'hi' }) })).status);
  check('cannot cheer someone you do not follow', sneaky === 403, String(sneaky));

  await go(a, '/dashboard');
  check('cheer appears on Today', await a.isVisible('[data-testid=cheers]') && /Arun/.test(await a.textContent('[data-testid=cheers]')));
  await a.tap('[data-testid=cheers] button:has-text("Dismiss")'); await a.waitForTimeout(800); await go(a, '/dashboard');
  check('cheers can be dismissed', !(await a.isVisible('[data-testid=cheers]')));
  await go(a, '/family');
  check('invite now shows Following', await a.isVisible('text=Following'));

  // Groups
  await go(a, '/groups');
  await a.fill('input[aria-label="Group name"]', 'Kakkanad office'); await a.tap('button:has-text("Create")');
  await a.waitForSelector('[data-testid=group-code]'); const code = (await a.textContent('[data-testid=group-code]')).trim();
  await go(bp, '/groups');
  await bp.fill('input[aria-label="Group code"]', 'ZZZZZZ'); await bp.tap('button:has-text("Join")'); await bp.waitForSelector('text=No group with that code');
  check('wrong group code rejected', true);
  await bp.fill('input[aria-label="Group code"]', code.toLowerCase()); await bp.tap('button:has-text("Join")');
  await bp.waitForSelector('[data-testid=group]');
  const rows = await bp.$$('[data-testid=group] ol li');
  check('leaderboard has both members', rows.length === 2 && /Meera/.test(await bp.textContent('[data-testid=group]')));
  check('Meera ranks first (she logged today)', /Meera/.test(await rows[0].textContent()));
  await shot(bp, '11-groups'); await noScroll(bp, 'groups');

  // Data export
  const exp = await a.evaluate(async () => { const r = await fetch('/api/account/export'); return { s: r.status, d: r.headers.get('content-disposition'), j: await r.json() }; });
  check('export downloads JSON with meals + activities', exp.s === 200 && /attachment/.test(exp.d) && exp.j.meals.length > 0 && exp.j.activities.length > 0 && exp.j.user.consentVersion);

  // Password reset via emailed link (printed to the server log without RESEND_API_KEY)
  await a.context().clearCookies();
  await go(a, '/login'); await a.tap('text=Forgot password?'); await a.waitForURL('**/forgot-password');
  await a.fill('input[type=email]', emailA); await a.tap('button:has-text("Email me a reset link")'); await a.waitForSelector("text=we've emailed a reset link");
  const unknown = await a.evaluate(async () => (await fetch('/api/auth/forgot', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"email":"nobody@example.com"}' })).status);
  check('forgot password does not reveal unknown emails', unknown === 200);
  await a.waitForTimeout(500);
  const log = fs.readFileSync(`${S}/server.log`, 'utf8');
  const link = [...log.matchAll(/(http:\/\/localhost:3100\/reset-password\?token=[\w-]+)/g)].pop()?.[1];
  check('reset email sent', Boolean(link));
  await a.goto(link, { waitUntil: 'networkidle' });
  await a.fill('input[type=password]', 'brand new pass 3'); await a.tap('main button');
  await a.waitForURL('**/dashboard', { timeout: 15000 });
  check('reset logs you in', true);
  const again = await a.evaluate(async (t) => (await fetch('/api/auth/reset', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: t, password: 'another one 4' }) })).status, new URL(link).searchParams.get('token'));
  check('reset link works only once', again === 400, String(again));
  const oldPw = await a.evaluate(async (e) => (await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e, password: 'meera pass 1' }) })).status, emailA);
  check('old password no longer works', oldPw === 401, String(oldPw));

  // Delete account (B)
  await go(bp, '/onboarding');
  await bp.tap('summary:has-text("Delete my account")'); await bp.fill('details input', 'DELETE');
  await bp.tap('button:has-text("Delete my account permanently")'); await bp.waitForURL('**/?deleted=1', { timeout: 15000 });
  const login = await bp.evaluate(async (e) => (await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: e, password: 'arun pass 22' }) })).status, emailB);
  check('deleted account cannot log in', login === 401, String(login));
  await go(a, '/family');
  check("deleted carer disappears from Meera's family list", !(await a.isVisible('text=Following')));
  await go(a, '/groups');
  check('deleted member leaves the leaderboard', (await a.$$('[data-testid=group] ol li')).length === 1);

  // Public pages
  const pub = await (await b.newContext()).newPage();
  for (const path of ['/privacy', '/delete-account']) { await pub.goto(BASE + path, { waitUntil: 'networkidle' }); check(`${path} is public`, !pub.url().includes('/login')); }

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await b.close();
  console.log(r.join('\n'));
  console.log(`\n${r.filter((x) => x.startsWith('PASS')).length}/${r.length} passed`);
})().catch((e) => { console.log(r.join('\n')); console.error(e); process.exit(1); });
