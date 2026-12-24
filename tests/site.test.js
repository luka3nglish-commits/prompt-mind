// npm test : opens the website the way a visitor would, on a phone and a laptop. No key, no account, nothing is sent to any AI.
// Set CHROME to your Chrome path if it isn't found. WEBKIT=path runs Safari's engine instead. SITE=https://... tests a live address.
const {chromium, webkit} = require('playwright-core');
const fs = require('fs'), path = require('path'), ROOT = path.resolve(__dirname, '..'), OUT = path.join(ROOT, 'tests/out');
const CHROME = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(p => fs.existsSync(p));
const SAFARI = process.env.WEBKIT, LIVE = process.env.SITE, URL0 = LIVE || 'https://prompt-mind.test/prompt-mind/', NAME = (LIVE ? 'live-' : '') + (SAFARI ? 'safari' : 'chrome');
const TYPES = {'.html': 'text/html', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json'};
let bad = 0;
(async () => {
  fs.mkdirSync(OUT, {recursive: true});
  if (!SAFARI && !CHROME) { console.log('Chrome not found: set CHROME to its path'); process.exit(1); }
  const b = SAFARI ? await webkit.launch({executablePath: SAFARI}) : await chromium.launch({executablePath: CHROME});
  await Promise.all([['phone', 440, 956], ['laptop', 1280, 800]].map(async ([name, w, h]) => {
    const ok = (c, m) => { console.log((c ? 'ok    ' : 'FAIL  ') + name + ': ' + m); if (!c) bad++; };
    const ctx = await b.newContext({viewport: {width: w, height: h}, deviceScaleFactor: 1.5, hasTouch: w < 800, ...(SAFARI ? {} : {permissions: ['clipboard-read', 'clipboard-write']})});
    if (!LIVE) await ctx.route('https://prompt-mind.test/**', r => {
      let f = path.join(ROOT, new URL(r.request().url()).pathname.replace('/prompt-mind/', '/')); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
      return fs.existsSync(f) ? r.fulfill({status: 200, contentType: TYPES[path.extname(f)] || 'text/plain', body: fs.readFileSync(f)}) : r.fulfill({status: 404, body: ''});
    });
    const p = await ctx.newPage(), errs = [], hosts = new Set();
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text())); p.on('request', r => /^http/.test(r.url()) && hosts.add(new URL(r.url()).host));
    // someone who used the old version comes back: their key and drafts are in this browser
    await p.goto(URL0 + 'old/'); await p.evaluate(() => { localStorage.setItem('pm-key', 'sk-ant-test-' + 'x'.repeat(40)); }); hosts.clear(); errs.length = 0;
    await p.goto(URL0); await p.waitForTimeout(1200);
    ok(await p.isVisible('#nohere') && /Paste it into any free AI/.test(await p.innerText('#nohere')), 'says what it does');
    ok(await p.isVisible('#full') && await p.getAttribute('#full', 'href') === 'https://claude.ai/artifact/VN2tEZjDHP5iYHaETmcDq4', 'button to the full version in Claude');
    ok(await p.isVisible('#older a') && await p.evaluate(() => document.querySelector('#older a').href) === URL0 + 'old/', 'link to the older version');
    ok(!await p.isVisible('#paste') && !await p.isVisible('#start') && !/not running here/i.test(await p.innerText('body')), 'no leftover parts that need Claude');
    ok(await p.isDisabled('#go'), 'the main button waits for an idea'); await p.screenshot({path: path.join(OUT, `${NAME}-${name}-start.png`), fullPage: true});
    for (const [k, idea, need] of [[0, 'a speech for my best friend’s wedding', /wedding/], [1, 'a lighthouse poster', /lighthouse/], [2, 'a dog jumping into a pool', /dog jumping/]]) {
      await p.locator('#kinds button').nth(k).click(); await p.fill('#want', idea); ok(/Make my message/.test(await p.innerText('#go')), 'the button reads Make my message'); await p.click('#go'); await p.waitForTimeout(250);
      const out = await p.inputValue('#out'); ok(need.test(out) && /^Be my prompt writer/.test(out) && !/undefined|\[object|NaN|<\/?(questions|prompt|fixed|goal)>/.test(out), `message ${k + 1} is whole (${out.split(/\s+/).length} words)`);
      ok(await p.isVisible('#pastehelp') && !await p.isVisible('#update') && !await p.isVisible('#worked'), 'shows what to do with it, nothing that needs Claude');
      if (!SAFARI) { await p.bringToFront(); await p.click('#copy'); await p.waitForFunction(() => /Copied|selected/.test(document.getElementById('copynote').textContent)); ok(/Copied/.test(await p.innerText('#copynote')), 'copy works'); }
    }
    await p.screenshot({path: path.join(OUT, `${NAME}-${name}-message.png`), fullPage: true});
    ok(!/I will use my own photo/.test(await p.inputValue('#out')), 'no photo is mentioned until they say so');
    await p.click('#own'); await p.click('#go'); await p.waitForTimeout(250);
    ok(/I will use my own photo/.test(await p.inputValue('#out')), 'own photo is mentioned in the message');
    await p.reload(); await p.waitForTimeout(600); ok(await p.locator('.saved').count() >= 3 && await p.isVisible('#savedbox'), 'earlier messages are still there after a reload');
    ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'nothing runs off the side');
    ok([...hosts].every(x => [new URL(URL0).host, 'fonts.googleapis.com', 'fonts.gstatic.com'].includes(x)), 'only talks to itself and the fonts: ' + [...hosts].join(', '));
    for (const f of ['icon.svg', 'manifest.webmanifest', 'share.png']) ok((await p.request.get(URL0 + f).catch(() => ({ok: () => !LIVE && fs.existsSync(path.join(ROOT, f))}))).ok(), f + ' is there');
    ok(!errs.length, 'no errors ' + errs.join(' | '));
    errs.length = 0; await p.click('#older a'); await p.waitForURL('**/old/'); await p.waitForTimeout(500);
    ok(await p.isVisible('#mindbox') && !await p.isVisible('#nomind'), 'the old version at /old still has their key');
    p.on('dialog', d => d.accept()); await p.click('#keyforget'); await p.waitForTimeout(200);
    ok(await p.evaluate(() => !localStorage.getItem('pm-key')) && await p.isVisible('#nomind'), 'and Remove key there still removes it');
    ok(!errs.length, 'the old version has no errors ' + errs.join(' | '));
    await ctx.close();
  }));
  await b.close(); console.log(bad ? bad + ' FAILED' : 'all passed'); process.exit(bad ? 1 : 0);
})();
