# Prompt Mind

**Type what you want. Claude asks a few quick questions, then writes one full, detailed prompt for the AI you picked.**

Use it here: **https://luka3nglish-commits.github.io/prompt-mind/**

It works for writing, pictures and video, and builds prompts for ChatGPT, Claude, Gemini and Grok. Claude fills in what an expert would add and makes sensible guesses about the rest. It then asks you about its riskiest guesses, up to 10 questions per prompt. Answer the ones you care about, tap **Update the prompt**, and copy the result into your AI.

For pictures and videos of yourself, you can add your own photo so Claude can see it while it writes. You still upload the photo to your image or video AI as normal.

## What you need

An Anthropic API key. Prompt Mind runs entirely in your browser and has no server of its own, so it uses your key to talk to Claude.

1. Sign in or sign up at the [Claude Console](https://platform.claude.com) (this is separate from a claude.ai chat account).
2. Add some credit under **Billing**. Some claude.ai plans include monthly API credits you can claim; see Anthropic's help pages.
3. Make a key under **API keys** and paste it into Prompt Mind once.

Each build or update is billed to your Anthropic account at [Anthropic's normal API prices](https://www.anthropic.com/pricing). In the Claude box you can switch between Claude Opus 5.5 (the default and best prompts), Sonnet 5.5 (faster and cheaper) and Haiku 5.5 (fastest and cheapest).

## Your key and your privacy

- Your key is kept only in your own browser. If you untick **Remember it on this device**, it lasts only until you close the tab. **Remove key** deletes it.
- Your key, your answers and any photo go straight from your browser to Anthropic's API (`api.anthropic.com`) and nowhere else. The page's security policy blocks it from contacting any other server. The only other request it makes is for its fonts.
- Your answers are saved in your browser so they are still there next time. Nothing is saved anywhere else.
- Anyone who can use your browser can use your key, so don't remember it on a shared computer. You can set a monthly spend limit for your key in the Claude Console.

## Run it yourself

It is a static site. Download or clone this repository and serve the folder with any web server, for example:

```
npx serve .
```

To change the Claude connection in `src/mind.js`:

```
npm install
npm run build   # bundles src/mind.js into mind.js
npm test        # runs the page in Chrome against a stand-in API (no key or money needed)
```

The tests need Google Chrome. Set `CHROME` to its path if it is not found.

## How it is built

- `index.html` is the page and its styles.
- `app.js` asks the questions, builds the instructions for Claude and shows the prompt.
- `src/mind.js` connects to Claude with the official [Anthropic TypeScript SDK](https://github.com/anthropics/anthropic-sdk-typescript), streams the reply, sends photos and explains errors in plain words. `mind.js` is its built bundle.

## Licence

MIT. See [LICENSE](LICENSE).
