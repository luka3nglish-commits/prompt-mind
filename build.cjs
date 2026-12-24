// npm run build : joins the files in src/ into one page, twice.
//   out/claude-page.html  the page that runs inside Claude (a Claude artifact)
//   index.html            the same page for this website. There is no Claude on a website, so it makes the paste message and points to the Claude page.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const at = (...f) => path.join(__dirname, ...f), read = f => fs.readFileSync(at('src', f), 'utf8').replace(/\r\n/g, '\n');
const CLAUDE = 'https://claude.ai/artifact/VN2tEZjDHP5iYHaETmcDq4', SITE = 'https://luka3nglish-commits.github.io/prompt-mind/';
const ABOUT = 'Type a rough idea, pick your AI, and get one full prompt to paste in. Free, for words, pictures and video.';
let page = read('page.html');
const swap = (from, to) => { if (page.split(from).length !== 2) throw new Error('page.html needs this exactly once: ' + from.slice(0, 60)); page = page.replace(from, () => to); };
for (const [mark, file] of [['/*PROMPTS*/', 'prompts.js'], ['/*DROP*/', 'drop.js'], ['/*STILLS*/', 'drop-stills.css']]) {
  const text = read(file); if (/<\/(script|style)/i.test(text)) throw new Error(file + ' must not contain a closing tag');
  swap(mark, text);
}
fs.mkdirSync(at('out'), {recursive: true}); fs.writeFileSync(at('out', 'claude-page.html'), page);

swap('Claude is not running here, but you can still use this. It makes a message you paste into any free AI, and that AI writes your prompt.', 'Fill this in to get a message. Paste it into any free AI and that AI writes your prompt.');
swap('Type a rough idea. Get one full, checked prompt to paste into your AI.', 'Type a rough idea. Get one full prompt for your AI.');
swap('Which AI will you paste it into?', 'Which AI is the prompt for?');
swap('Paste this into any chat AI and it does the same steps there.', 'Paste this into any chat AI and it writes your prompt.');
swap('Your earlier prompts</h2>', 'Your earlier messages</h2>');
swap("no ? 'Claude is not running here' :", "no ? 'Have a Claude account?' :");
swap('If you have a Claude account and someone sent you this page, open the menu on the page’s title and choose Duplicate. Your own copy runs on your own plan. Without Claude, make a message and paste it into any free AI.', 'The full version runs inside Claude. It looks things up, then writes and checks the prompt for you. Open it, tap the page’s title, and choose Duplicate. Your own copy runs on your own plan.');
swap('<button class="line" id="paste" type="button" style="justify-self:start">Make a message for another AI</button></div>', `<a class="line" id="full" href="${CLAUDE}" target="_blank" rel="noopener noreferrer" style="justify-self:start">Open it in Claude</a><button class="line" id="paste" type="button" hidden>Make a message for another AI</button></div>
  <p class="small mute" id="older">Used the older version with your own key? <a href="old/" style="color:#fff;display:inline-block;padding:10px 0">It is still here</a></p>`);
swap(page.match(/<meta name="claude:search"[^>]*>/)[0], `<meta name="description" content="${ABOUT}">
<meta property="og:title" content="Prompt Mind">
<meta property="og:description" content="${ABOUT}">
<meta property="og:type" content="website">
<meta property="og:url" content="${SITE}">
<meta property="og:image" content="${SITE}share.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#1440ff">
<meta name="referrer" content="no-referrer">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="manifest" href="manifest.webmanifest">`);
// Only the page's own scripts may run, and the page may not contact anything but its fonts.
const hashes = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`);
swap('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src ${hashes.join(' ')}; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data: blob:; manifest-src 'self'; base-uri 'none'; form-action 'none'">`);
fs.writeFileSync(at('index.html'), page);
console.log('index.html', fs.statSync(at('index.html')).size, 'bytes');
