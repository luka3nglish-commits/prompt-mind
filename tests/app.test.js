// npm test : runs the real page in Chrome against a stand-in for the Anthropic API.
// No real key is used and nothing is sent to Anthropic. Set CHROME to your Chrome path if it isn't found.
const { chromium } = require('playwright-core');
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..'), SITE = 'https://prompt-mind.test/';
const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const FAKE_KEY = 'sk-ant-test-' + 'x'.repeat(40);
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok    ' : 'FAIL  ') + m); if (!c) bad++; };

const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json'};
const sse = (text, stop = 'end_turn') => [
  ['message_start', {type: 'message_start', message: {id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, stop_sequence: null, usage: {input_tokens: 10, output_tokens: 1}}}],
  ['content_block_start', {type: 'content_block_start', index: 0, content_block: {type: 'text', text: ''}}],
  ...text.match(/[\s\S]{1,40}/g).map(t => ['content_block_delta', {type: 'content_block_delta', index: 0, delta: {type: 'text_delta', text: t}}]),
  ['content_block_stop', {type: 'content_block_stop', index: 0}],
  ['message_delta', {type: 'message_delta', delta: {stop_reason: stop, stop_sequence: null}, usage: {output_tokens: 20}}],
  ['message_stop', {type: 'message_stop'}],
].map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join('');
const REPLY = 'You are writing a short, warm email to a landlord about the hot water.\n@@@\n- Is it fully off, or just lukewarm?\n- How long has it been like this?';

(async () => {
  fs.mkdirSync(path.join(ROOT, 'tests/out'), {recursive: true});
  if (!CHROME) { console.log('Chrome not found: set CHROME to its path'); process.exit(1); }
  const b = await chromium.launch({executablePath: CHROME, headless: true});
  let api = []; let next = []; // next: queue of {status, body} the stand-in API answers with
  const open = async (w = 1280, ctx) => {
    ctx = ctx || await b.newContext({viewport: {width: w, height: 900}, serviceWorkers: 'block'});
    await ctx.route('**/*', async r => {
      const u = new URL(r.request().url());
      if (u.origin + '/' === SITE) {
        const f = path.join(ROOT, u.pathname === '/' ? 'index.html' : u.pathname);
        return fs.existsSync(f) ? r.fulfill({status: 200, contentType: TYPES[path.extname(f)] || 'application/octet-stream', body: fs.readFileSync(f)}) : r.fulfill({status: 404, body: ''});
      }
      if (u.hostname === 'api.anthropic.com') {
        if (r.request().method() === 'OPTIONS') return r.fulfill({status: 204, headers: {'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'POST'}});
        api.push({headers: await r.request().allHeaders(), body: JSON.parse(r.request().postData() || '{}')});
        const n = next.shift() || {status: 200, body: sse(REPLY)};
        const cors = {'access-control-allow-origin': '*'};
        if (n.status !== 200) return r.fulfill({status: n.status, headers: cors, contentType: 'application/json', body: JSON.stringify({type: 'error', error: {type: n.type || 'api_error', message: n.message || 'error'}})});
        return r.fulfill({status: 200, headers: cors, contentType: 'text/event-stream', body: n.body});
      }
      if (/fonts\.(googleapis|gstatic)\.com/.test(u.hostname)) return r.fulfill({status: 200, body: ''});
      return r.abort();
    });
    const p = await ctx.newPage(); p.errs = [];
    p.on('pageerror', e => p.errs.push(e.message));
    p.on('console', m => { if (m.type() === 'error' && !/fonts/.test(m.text())) p.errs.push(m.text()); });
    await p.goto(SITE); await p.waitForTimeout(400); return p;
  };
  const connect = async (p, remember = true) => { await p.fill('#keyin', FAKE_KEY); if (!remember) await p.uncheck('#keyrem'); await p.click('#keysave'); await p.waitForTimeout(200); };
  const build = async (p, goal = 'An email to my landlord about the hot water') => { await p.fill('#f-goal', goal); await p.click('#better'); await p.waitForTimeout(900); };
  const status = p => p.evaluate(() => document.body.innerText);

  // 1. first visit: the key panel shows, Claude's box doesn't, and nothing errors
  let p = await open();
  ok(await p.isVisible('#nomind') && !(await p.isVisible('#mindbox')), 'first visit shows the key panel, not the Claude box');
  ok(p.errs.length === 0, 'no page errors or blocked resources' + (p.errs.length ? ': ' + p.errs.join(' | ') : ''));
  ok(await p.isVisible('#keytop'), 'the top of the page says Claude is not connected yet');
  await p.fill('#keyin', 'hello'); await p.click('#keysave');
  ok(/does not look like an Anthropic API key/.test(await p.textContent('#keymsg')), 'a wrong-looking key is refused with a reason');

  // 2. connecting with a key, and building a prompt through the real connector
  await connect(p);
  ok(await p.isVisible('#mindbox') && !(await p.isVisible('#nomind')), 'after connecting, the Claude box shows');
  ok(!(await p.isVisible('#keytop')), 'and the not-connected line goes away');
  ok(await p.inputValue('#modelsel') === 'claude-opus-5-5', 'the default model is Claude Opus 5.5');
  api = []; await build(p);
  const q = api[0] || {headers: {}, body: {}};
  ok(api.length === 1, 'one request went to the Anthropic API');
  ok(q.headers['x-api-key'] === FAKE_KEY || q.headers['authorization'] === 'Bearer ' + FAKE_KEY, 'it carries the visitor key');
  ok(q.headers['anthropic-dangerous-direct-browser-access'] === 'true', 'it sends the direct browser access header');
  ok(/server-side-fallback-2026-07-01/.test(q.headers['anthropic-beta'] || '') && q.body.fallbacks === 'default', 'refusal fallbacks are on for Opus');
  ok(q.body.model === 'claude-opus-5-5' && q.body.stream === true && q.body.output_config?.effort === 'medium', 'Opus 5.5, streamed, effort medium');
  ok(typeof q.body.messages?.[0]?.content === 'string' && /landlord/.test(q.body.messages[0].content), 'the request holds what the person typed');
  const txt = await status(p);
  ok(/warm email to a landlord/.test(txt), 'the prompt Claude wrote is shown');
  ok(await p.locator('#mqlist input:visible').count() === 2, "Claude's 2 questions are shown");
  const saved = await p.evaluate(() => localStorage.getItem('pmg-state') || '');
  ok(!saved.includes(FAKE_KEY), 'the key is not stored inside the saved answers');
  await p.screenshot({path: path.join(ROOT, 'tests/out/desktop.png'), fullPage: false});

  // 3. reopening keeps the key when remembered
  await p.reload(); await p.waitForTimeout(400);
  ok(await p.isVisible('#mindbox'), 'a remembered key survives a reload');

  // 4. an account without fallbacks gets asked again without them
  api = []; next = [{status: 400, type: 'invalid_request_error', message: 'fallbacks: not available for this organization'}, {status: 200, body: sse(REPLY)}];
  await build(p, 'A thank-you note to my neighbour');
  ok(api.length >= 2 && api[api.length - 1].body.fallbacks === undefined, 'a 400 about fallbacks is retried without them');

  // 5. other models
  await p.selectOption('#modelsel', 'claude-haiku-5-5'); api = []; next = [];
  await build(p, 'A packing list for a weekend camping trip');
  ok(api[0]?.body.model === 'claude-haiku-5-5' && api[0]?.body.fallbacks === undefined, 'Haiku 5.5 is used when picked, without fallbacks');
  await p.selectOption('#modelsel', 'claude-opus-5-5');

  // 6. errors
  next = [{status: 429, type: 'rate_limit_error', message: 'rate'}, {status: 429, type: 'rate_limit_error', message: 'rate'}, {status: 429, type: 'rate_limit_error', message: 'rate'}];
  await build(p, 'A toast for my brother’s wedding'); await p.waitForTimeout(2500);
  ok(/rate limit/.test(await status(p)), 'a rate limit is explained');
  next = [{status: 400, type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.'}];
  await build(p, 'A cover letter for a barista job'); await p.waitForTimeout(300);
  ok(/no credits left/.test(await status(p)), 'an empty credit balance is explained');
  next = [{status: 200, body: sse('I can’t help with that.', 'refusal')}];
  await build(p, 'A bedtime story about a dragon'); await p.waitForTimeout(300);
  ok(/declined/.test(await status(p)), 'a refusal is explained');
  next = [{status: 401, type: 'authentication_error', message: 'invalid x-api-key'}];
  await build(p, 'A poem about the sea');
  ok(await p.isVisible('#nomind') && /did not accept this API key/.test(await p.textContent('#keymsg')), 'a refused key sends the person back to the key panel');
  ok(await p.evaluate(() => !localStorage.getItem('pm-key') && !sessionStorage.getItem('pm-key')), 'and the refused key is removed');

  // 7. photos reach Claude as image blocks
  await connect(p); api = []; next = [];
  const img = await p.evaluate(async () => {
    const c = document.createElement('canvas'); c.width = 3000; c.height = 2000; c.getContext('2d').fillRect(0, 0, 50, 50);
    const blob = await new Promise(r => c.toBlob(r, 'image/png'));
    await window.PromptMind.sample('Look at this', {images: [new File([blob], 'a.png', {type: 'image/png'})]});
    return true;
  }).catch(e => e.message);
  const blocks = api[0]?.body.messages?.[0]?.content || [];
  ok(img === true && blocks[0]?.type === 'image' && blocks[0].source.type === 'base64' && blocks[1]?.type === 'text', 'a photo goes as a base64 image block before the text');
  ok(blocks[0]?.source.media_type === 'image/jpeg', 'a large photo is shrunk to a JPEG first');

  // 8. removing the key, and not remembering it
  await p.click('#keyforget');
  ok(await p.isVisible('#nomind') && await p.evaluate(() => !localStorage.getItem('pm-key')), 'Remove key takes it out of the browser');
  const ctx = await b.newContext({viewport: {width: 375, height: 860}, serviceWorkers: 'block'});
  p = await open(375, ctx);
  await p.screenshot({path: path.join(ROOT, 'tests/out/phone-first.png')});
  await p.click('#keygo'); await p.waitForTimeout(600);
  ok(await p.evaluate(() => document.activeElement.id === 'keyin'), 'on a phone, the top link jumps to the key box');
  await p.screenshot({path: path.join(ROOT, 'tests/out/phone-key.png')});
  await connect(p, false);
  ok(await p.evaluate(() => !localStorage.getItem('pm-key') && !!sessionStorage.getItem('pm-key')), 'an unremembered key lives only for this tab');
  await p.screenshot({path: path.join(ROOT, 'tests/out/phone.png'), fullPage: false});
  const p2 = await ctx.newPage(); await p2.goto(SITE); await p2.waitForTimeout(300);
  ok(await p2.isVisible('#nomind'), 'a new tab asks for it again');
  const wide = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  ok(wide, 'nothing spills sideways on a phone');
  ok(p.errs.length === 0, 'no errors on the phone page' + (p.errs.length ? ': ' + p.errs.join(' | ') : ''));

  await b.close();
  console.log(bad ? `\n${bad} FAILED` : '\nall passed');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
