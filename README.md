# Glimpse · 见微

[Open Glimpse ↗](https://glimpse-jiayi.xyz) · English and Chinese · Mobile and desktop

Glimpse lets you take one question to two traditions, Tarot and the *I Ching*. You can return to the same question in the other mode without typing it again.

> I want to pick up a project I put aside months ago. What should I pay attention to first?

## Two ways to explore a question

**Tarot**  
Turn over three cards, one at a time. The first describes the present, the second a key influence, and the third a possible direction. Read the cards individually, then see how the interpretation draws connections between them.

**I Ching**  
Shake the coins three times to build a six-line hexagram from the bottom up. The result shows which lines change and how the app selects the relevant passages. Expand the text to read the original Chinese alongside Wang Bi’s commentary where available.

## Reading across languages

Switch between English and Chinese to revisit a reading. The English view offers generated translations of selected passages and keeps the original text within reach for comparison.

Glimpse is a tool for reflection. A reading offers a possible interpretation of a situation, and you decide what to do with it.

## Public source

This edition uses card names, symbols, and upright or reversed labels in place of the illustrated deck. The draw and interpretation logic is the same.

## Run locally

Use Node.js 22.13 or later and pnpm 11.25.0.

```sh
git clone https://github.com/CoCcocStrauss/Glimpse.git
cd Glimpse
pnpm install --frozen-lockfile
cp .env.example .env.local
pnpm dev
```

Open [localhost:3000](http://localhost:3000). To enable generated interpretations, set `DEEPSEEK_API_KEY` in `.env.local` and restart the server. Without a key you can still draw cards and cast coins. The interpretation step will report that the model is unavailable.

## How a reading works

1. The browser [draws cards](lib/tarot.ts) or [casts six lines](lib/iching.ts). It keeps the daily result and language preference in local storage.
2. The [server route](app/api/reading/route.ts) reconstructs the cards or hexagram from the submitted values. For an *I Ching* reading, [passage selection](lib/reading.ts) determines which texts and commentaries to use.
3. The server sends the question, reading material, and any daily context to DeepSeek for interpretation. The API key stays on the server. If you allow location access, the browser sends rounded coordinates to Open-Meteo for a weather label. Weather has no effect on the draw.

## Checks

```sh
pnpm build
pnpm test
```

The [integration test](tests/reading-isolation.mjs) uses the built route and a local model stub. It checks that separate readings stay independent and that incomplete translations are rejected. No live model key is required.

See [text and method notes](SOURCES.md) and [translation notes](docs/english-text-and-rights.md) for sources and limitations.
