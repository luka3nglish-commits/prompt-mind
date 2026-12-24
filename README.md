# Prompt Mind

**Type a rough idea. Get one full prompt to paste into your AI.** It works for words, pictures and video.

![Prompt Mind](share.png)

There are two ways to use it, and both are free to open.

| | Website | Inside Claude |
|---|---|---|
| Open it | **https://luka3nglish-commits.github.io/prompt-mind/** | **[Prompt Mind in Claude](https://claude.ai/artifact/VN2tEZjDHP5iYHaETmcDq4)** |
| You need | Any chat AI, such as ChatGPT, Gemini or Grok | A Claude account. It has only been tried on a paid plan so far. |
| What it does | Makes one message. Paste it into your chat AI, answer up to 3 questions, and that AI writes your prompt. | Looks up how your AI works right now, writes the prompt, checks it, fixes it, and asks a few quick questions. |

To use the Claude version, open it, tap the page's title and choose **Duplicate**. Your own copy runs on your own Claude plan and counts towards its limits. Copies do not get later updates.

## Your privacy

- The website has no tracking, and nothing behind it that collects what you type. That stays in your browser until you copy the message and paste it somewhere yourself.
- The only other thing it loads is its fonts, from Google Fonts. The page's security policy blocks everything else.
- Your earlier messages are saved in your own browser. **Remove** deletes one.

## The older version

The first Prompt Mind, which writes prompts with your own Anthropic API key, is still at **https://luka3nglish-commits.github.io/prompt-mind/old/**. It works differently: what you type there goes, with your key, straight to Anthropic. If you saved a key there, it is still in your browser. **Remove key** on that page deletes it.

## Change it yourself

It is a static site with no libraries to install. Edit the files in `src/`, then run:

```
npm run build   # joins src/ into index.html, and into out/claude-page.html for the Claude version
```

- `src/page.html` is the page, its styles and how it behaves.
- `src/prompts.js` is everything it says to an AI.
- `src/drop.js` draws the drop of liquid chrome. `src/drop-stills.css` holds still pictures of it for slower devices.
- `old/` is the older version. `npm run build:old` rebuilds its Claude connection.

Do not edit `index.html` by hand. Its security policy lists a fingerprint of each script, and the build works them out.

To run the tests you need Google Chrome. They use no key and no money, and send nothing to any AI:

```
npm install
npm test
```

## Licence

MIT. See [LICENSE](LICENSE).
