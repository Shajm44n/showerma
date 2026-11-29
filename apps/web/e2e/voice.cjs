const { chromium, devices } = require('playwright');
const S = process.env.E2E_OUT || require('path').join(__dirname, 'out'); require('fs').mkdirSync(S, { recursive: true }); const BASE = 'http://localhost:3100'; const r = [];
const check = (n, ok, x = '') => r.push(`${ok ? 'PASS' : 'FAIL'}  ${n}${x ? '  ' + x : ''}`);
const SH = `${S}/shots-voice`; require('fs').mkdirSync(SH, { recursive: true });
const shot = (p, n) => p.screenshot({ path: `${SH}/${n}.png` });
const noScroll = async (p, n) => check(`no sideways scroll (${n})`, !(await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1)));
const closeBadge = async (p) => { for (let i = 0; i < 3 && await p.isVisible('[role=dialog][aria-label="New badge"]'); i++) { await p.tap('[role=dialog][aria-label="New badge"] button'); await p.waitForTimeout(300); } };
const go = async (p, path) => { await p.goto(BASE + path, { waitUntil: 'networkidle' }); await closeBadge(p); };

// Scripted microphone + speaker: phrases queued in window.__say are "heard" one per start().
const FAKE_SPEECH = () => {
  window.__say = []; window.__spoken = [];
  class FakeRec {
    constructor() { this.lang = 'en-IN'; this.interimResults = false; this.continuous = false; }
    start() {
      const phrase = window.__say.shift();
      window.__lastLang = this.lang;
      setTimeout(() => {
        if (!phrase) { this.onerror?.({ error: 'no-speech' }); this.onend?.(); return; }
        const half = phrase.split(' ').slice(0, 2).join(' ');
        this.onresult?.({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: half } }] });
        setTimeout(() => {
          this.onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: phrase } }] });
          setTimeout(() => this.onend?.(), 100);
        }, 600);
      }, 300);
    }
    stop() { setTimeout(() => this.onend?.(), 50); }
    abort() {}
  }
  window.SpeechRecognition = FakeRec; window.webkitSpeechRecognition = FakeRec;
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: { speak: (u) => { window.__spoken.push(u.text); setTimeout(() => u.onend?.(), 400); }, cancel: () => {}, addEventListener: () => {}, removeEventListener: () => {}, getVoices: () => [
    { name: 'eSpeak English', lang: 'en-IN' }, { name: 'Google UK English Male', lang: 'en-GB' },
    { name: 'Microsoft Neerja Online (Natural) - English (India)', lang: 'en-IN' }, { name: 'Google English (India)', lang: 'en-IN' },
  ] } });
  window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
};

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['Pixel 7'], timezoneId: 'Asia/Kolkata' });
  await ctx.addInitScript(FAKE_SPEECH);
  const a = await ctx.newPage();
  const errors = []; a.on('pageerror', e => errors.push(e.message));
  await a.goto(BASE + '/signup', { waitUntil: 'networkidle' });
  await a.fill('input[type=email]', `voice${Date.now()}@example.com`); await a.fill('input[autocomplete=new-password]', 'voice pass 11'); await a.fill('input[autocomplete=off]', 'invite123');
  await a.check('form input[type=checkbox]'); await a.tap('button:has-text("Create account")'); await a.waitForURL('**/onboarding', { timeout: 20000 }); await a.waitForLoadState('networkidle');
  await a.fill('[name=name]', 'Divya'); await a.fill('[name=age]', '30'); await a.fill('[name=heightCm]', '160'); await a.fill('[name=weightKg]', '68');
  await a.tap('button:has-text("Next")'); await a.fill('[name=dailyBudget]', '400'); await a.tap('button:has-text("Next")'); await a.tap('button:has-text("Finish")');
  await a.waitForURL('**/dashboard'); await closeBadge(a);

  // 1. Per-meal split on Today
  const allow = async () => Object.fromEntries(await Promise.all(['breakfast', 'lunch', 'snack', 'dinner'].map(async (s) => [s, (await a.textContent(`[data-testid=allowance-${s}]`).catch(() => null))])));
  const before = await allow();
  const kc = (t) => Number((t || '').match(/≤ (\d+) kcal/)?.[1]);
  const target = Number((await a.textContent('main')).match(/Target\s*(\d+)/)?.[1]);
  check('Today shows each meal\'s own share (kcal + ₹)', ['breakfast', 'lunch', 'snack', 'dinner'].every((s) => /≤ \d+ kcal · ₹\d+/.test(before[s] || '')), JSON.stringify(before));
  check('shares add up to the day', Math.abs(['breakfast', 'lunch', 'snack', 'dinner'].reduce((x, s) => x + kc(before[s]), 0) - target) <= 3, `target ${target}`);
  check('lunch gets the biggest share', kc(before.lunch) > kc(before.dinner) && kc(before.dinner) > kc(before.breakfast));
  await shot(a, '01-today-split'); await noScroll(a, 'today');

  // 2. Voice logging from Today
  await a.evaluate(() => window.__say.push('Two puttu and kadala curry for breakfast, 60 rupees'));
  await a.tap('[data-testid=today-voice]'); await a.waitForURL('**/meals?voice=1');
  await a.waitForSelector('[role=dialog][aria-label="Log a meal by voice"]');
  check('voice sheet opens from Today', true);
  await a.tap('[data-testid=voice-mic]');
  await a.waitForSelector('[data-testid=voice-live]');
  check('live words appear while speaking', /Two puttu/.test(await a.textContent('[data-testid=voice-live]')));
  await shot(a, '02-voice-listening');
  await a.waitForSelector('[data-testid=voice-detected]');
  const det = await a.textContent('[data-testid=voice-detected]');
  check('meal and price picked up from speech', /Breakfast/.test(det) && /₹60/.test(det), det);
  check('transcript editable', (await a.inputValue('[data-testid=voice-text]')).includes('kadala'));
  check('speech language is Indian English', (await a.evaluate(() => window.__lastLang)) === 'en-IN');
  await shot(a, '03-voice-review');
  await a.tap('button:has-text("Work out the calories")');
  await a.waitForSelector('[data-testid=meal-share]', { timeout: 30000 });
  check('lands on review with breakfast selected', (await a.textContent('button[aria-pressed=true]')).includes('Breakfast'));
  check('price filled from speech', (await a.inputValue('input[placeholder="0"]')) === '60');
  check('review shows this meal\'s share', /Breakfast share: up to \d+ kcal · ₹\d+/.test(await a.textContent('[data-testid=meal-share]')));
  await shot(a, '04-meal-share'); await noScroll(a, 'review');
  await a.tap('main button:has-text("Log meal")'); await a.waitForSelector('text=✓ Logged');

  await go(a, '/dashboard');
  const after = await allow();
  check('breakfast now shows eaten / share', /\d+ \/ \d+ kcal/.test(await a.textContent('li:has-text("Breakfast")')));
  check('other meals re-balanced, still capped', kc(after.lunch) > 0 && kc(after.lunch) <= Math.round(kc(before.lunch) * 1.25) + 1, `${kc(before.lunch)} -> ${kc(after.lunch)}`);

  // 3. Keyboard-dictation fallback when the browser has no speech recognition
  const noSpeech = await b.newContext({ ...devices['Pixel 7'] });
  await noSpeech.addInitScript(() => { delete window.SpeechRecognition; delete window.webkitSpeechRecognition; });
  await noSpeech.addCookies((await ctx.cookies()).map((c) => ({ ...c })));
  const n = await noSpeech.newPage();
  await n.goto(BASE + '/meals?voice=1', { waitUntil: 'networkidle' });
  check('fallback explains keyboard dictation', await n.isVisible('[data-testid=voice-fallback]'));
  await n.fill('[data-testid=voice-text]', 'chapati and dal for dinner');
  check('fallback still detects the meal', /Dinner/.test(await n.textContent('[data-testid=voice-detected]')));
  await noSpeech.close();

  // 4. Consultant chat: voice in, talk back, hands-free conversation
  await go(a, '/companion');
  const starters = await a.textContent('[data-testid=starters]');
  check('openers use this meal\'s own allowance', /I've got about \d+ kcal and ₹\d+/.test(starters), starters.slice(0, 90));
  await a.evaluate(() => window.__say.push('What should I have for lunch today'));
  await a.tap('[data-testid=chat-mic]');
  await a.waitForSelector('[data-testid=live-transcript]');
  check('chat shows live words while you speak', true);
  await a.waitForSelector('text=(Sample answer.)', { timeout: 30000 });
  check('spoken message sent and answered', (await a.textContent('main')).includes('What should I have for lunch today'));
  const reply = (await a.$$eval('main .whitespace-pre-wrap', (e) => e.map((x) => x.textContent))).pop();
  check('consultant tone, plans within one meal\'s share', /not spend the whole day's budget on one plate/.test(reply) && /kcal/.test(reply), reply.slice(0, 200));
  check('no talking back until switched on', (await a.evaluate(() => window.__spoken.length)) === 0);
  await a.tap('[data-testid=talk-back]');
  await a.fill('input[aria-label=Message]', 'Cheap protein ideas?'); await a.tap('button:has-text("Send")');
  await a.waitForFunction(() => window.__spoken.length >= 1, null, { timeout: 30000 });
  check('reply read aloud with talk-back on', /quick consult/.test(await a.evaluate(() => window.__spoken.join(' '))));
  await a.reload({ waitUntil: 'networkidle' });
  check('talk-back setting remembered', (await a.getAttribute('[data-testid=talk-back]', 'aria-pressed')) === 'true');

  await a.tap('[data-testid=voice-menu]');
  const firstVoice = await a.$eval('select[aria-label=Voice] option', (o) => o.textContent);
  check('most natural Indian voice offered first', /Neerja/.test(firstVoice), firstVoice);
  check('robotic voice ranked last', /eSpeak/.test(await a.$eval('select[aria-label=Voice] option:last-child', (o) => o.textContent)));
  await a.evaluate(() => { window.__spoken = []; });
  await a.tap('button:has-text("Hear it")');
  await a.waitForFunction(() => window.__spoken.length > 0);
  check('voice preview plays', /figure out what's for lunch/.test(await a.evaluate(() => window.__spoken[0])));
  const tts = await a.evaluate(async () => (await fetch('/api/tts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"text":"hi","lang":"en"}' })).status);
  check('premium voice off without a key (phone voice used)', tts === 501, String(tts));
  await a.tap('[data-testid=voice-menu]');
  await a.evaluate(() => { window.__spoken = []; window.__say.push('Give me a dinner idea', 'Thanks, that works'); });
  await a.tap('[data-testid=start-conversation]');
  await a.waitForSelector('[data-testid=conversation]');
  await shot(a, '05-conversation');
  await a.waitForFunction(() => document.querySelector('main').innerText.includes('Thanks, that works'), null, { timeout: 60000 });
  await a.waitForFunction(() => window.__spoken.join(' ').split('quick consult').length >= 3, null, { timeout: 60000 });
  const convo = await a.textContent('main');
  check('hands-free: listens, replies aloud, listens again', convo.includes('Give me a dinner idea') && convo.includes('Thanks, that works'));
  await a.tap('button:has-text("End conversation")');
  check('conversation can be ended', await a.isVisible('input[aria-label=Message]'));
  await shot(a, '06-chat'); await noScroll(a, 'chat');

  // 5. Delivery + MCP use the meal's share, not the whole day
  const sug = await a.evaluate(async () => (await (await fetch('/api/delivery/suggest', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ provider: 'swiggy', slot: 'dinner' }) })).json()));
  check('delivery search budgets for dinner only', sug.allowance?.slot === 'dinner' && sug.allowance.budget < sug.budget.remaining, `dinner ₹${sug.allowance?.budget} vs day ₹${sug.budget?.remaining}`);
  const { key } = await a.evaluate(async () => (await fetch('/api/connector/keys', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"label":"t"}' })).json());
  const rpc = async (id, method, params) => (await fetch(BASE + '/api/mcp', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${key}` }, body: JSON.stringify({ jsonrpc: '2.0', id, method, params }) })).json();
  await rpc(0, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } });
  const st = JSON.parse((await rpc(1, 'tools/call', { name: 'get_today_status', arguments: {} })).result.content[0].text);
  check('Claude sees per-meal allowances', st.perMeal?.length === 4 && st.perMeal.find((m) => m.meal === 'breakfast').eaten === true && /never the whole day/.test(st.rule));

  check('no page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  await b.close();
  console.log(r.join('\n')); console.log(`\n${r.filter((x) => x.startsWith('PASS')).length}/${r.length} passed`);
})().catch((e) => { console.log(r.join('\n')); console.error(String(e).slice(0, 1500)); process.exit(1); });
