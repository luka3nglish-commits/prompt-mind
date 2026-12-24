// Connects Prompt Mind to Claude with the visitor's own Anthropic API key.
// The key is kept only in this browser (localStorage, or sessionStorage when
// the visitor doesn't want it remembered) and is sent only to api.anthropic.com.
import Anthropic from '@anthropic-ai/sdk';

const KEY = 'pm-key', MODEL = 'pm-model';
export const MODELS = [
  {id: 'claude-opus-5-5', name: 'Claude Opus 5.5', note: 'best prompts (default)'},
  {id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', note: 'faster, about half the cost'},
  {id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', note: 'fastest and cheapest'},
];
// Models that can hand a declined request to another model on Anthropic's side.
const FALLBACK = new Set(['claude-opus-5-5', 'claude-sonnet-5-5']);

export const getKey = () => localStorage.getItem(KEY) || sessionStorage.getItem(KEY) || '';
export function setKey(key, remember) {
  localStorage.removeItem(KEY); sessionStorage.removeItem(KEY);
  (remember ? localStorage : sessionStorage).setItem(KEY, key.trim());
}
export function forgetKey() { localStorage.removeItem(KEY); sessionStorage.removeItem(KEY); }
export const remembered = () => !!localStorage.getItem(KEY);
export const looksLikeKey = k => /^sk-ant-[A-Za-z0-9_\-]{20,}$/.test(k.trim());
export const getModel = () => {
  const m = localStorage.getItem(MODEL);
  return MODELS.some(x => x.id === m) ? m : MODELS[0].id;
};
export const setModel = m => { if (MODELS.some(x => x.id === m)) localStorage.setItem(MODEL, m); };

const fail = (code, message) => Object.assign(new Error(message), {code});

// Phone photos are often too large to send as they are, so big ones are
// redrawn at most 1568 px on the long side (the size Claude reads at).
const LONG = 1568, RAW_OK = 3.5 * 1024 * 1024;
async function imageBlock(file) {
  let blob = file, type = file.type;
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) throw fail('image_rejected', 'That file is not a photo Claude can read.');
  const scale = Math.min(1, LONG / Math.max(bmp.width, bmp.height));
  if (scale < 1 || file.size > RAW_OK || type === 'image/gif') {
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9)); type = 'image/jpeg';
  }
  bmp.close?.();
  const buf = new Uint8Array(await blob.arrayBuffer());
  let bin = ''; for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return {type: 'image', source: {type: 'base64', media_type: type, data: btoa(bin)}};
}

// Turns the SDK's errors into the codes and plain words the page shows.
function explain(e) {
  if (e instanceof Anthropic.APIUserAbortError) return Object.assign(new Error('Stopped'), {name: 'AbortError'});
  if (e?.code && !(e instanceof Anthropic.APIError)) return e;
  const msg = String(e?.error?.error?.message || e?.message || '');
  if (e instanceof Anthropic.AuthenticationError) return fail('bad_key', 'Anthropic did not accept this API key. Check it, or make a new one.');
  if (e instanceof Anthropic.PermissionDeniedError) return fail('no_access', 'This API key is not allowed to do that. Check its workspace and limits in the Claude Console.');
  if (e instanceof Anthropic.RateLimitError) return fail('rate_limited', 'Your Anthropic account has hit its rate limit.');
  if (/credit balance/i.test(msg)) return fail('no_credit', 'Your Anthropic account has no credits left. Add some under Billing in the Claude Console.');
  if (e instanceof Anthropic.BadRequestError && /image/i.test(msg)) return fail('image_rejected', msg);
  if (e instanceof Anthropic.NotFoundError) return fail('model', 'Your account cannot use the model picked in settings. Choose another one.');
  if (e?.status === 529 || /overloaded/i.test(msg)) return fail('busy', 'Claude is very busy right now. Try again in a minute.');
  if (e instanceof Anthropic.APIConnectionError) return fail('offline', 'Could not reach Claude. Check your internet connection.');
  return fail('api', msg || 'Something went wrong talking to Claude.');
}

// sample(input, {signal, onText, images}) streams Claude's reply and returns {text}.
export async function sample(input, opts = {}) {
  const apiKey = getKey();
  if (!apiKey) throw fail('no_key', 'Add your Anthropic API key first.');
  const client = new Anthropic({apiKey, dangerouslyAllowBrowser: true, maxRetries: 2});
  const model = getModel();
  try {
    const pics = opts.images?.length ? await Promise.all(opts.images.map(imageBlock)) : [];
    const content = pics.length ? [...pics, {type: 'text', text: input}] : input;
    const params = {
      model, max_tokens: 32000,
      output_config: {effort: 'medium'},
      messages: [{role: 'user', content}],
    };
    const run = async withFallback => {
      const p = withFallback && FALLBACK.has(model) ? {...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default'} : params;
      const stream = client.beta.messages.stream(p, {signal: opts.signal});
      stream.on('text', (_, snapshot) => opts.onText?.({text: snapshot}));
      return stream.finalMessage();
    };
    let msg;
    try { msg = await run(true); }
    catch (e) {
      // An account that can't use refusal fallbacks gets a 400 that names them; ask again without.
      if (e instanceof Anthropic.BadRequestError && /fallback/i.test(String(e.message))) msg = await run(false);
      else throw e;
    }
    if (msg.stop_reason === 'refusal') throw fail('refused', 'Claude declined to write this one. Try describing what you want differently.');
    const text = msg.content.filter(b => b.type === 'text').map(b => b.text).join('');
    return {text, truncated: msg.stop_reason === 'max_tokens'};
  } catch (e) { throw explain(e); }
}

sample.limits = async () => ({images: {maxCount: 4, maxInputBytes: 40 * 1024 * 1024, mediaTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif']}});

window.PromptMind = {sample, getKey, setKey, forgetKey, remembered, looksLikeKey, getModel, setModel, MODELS};
