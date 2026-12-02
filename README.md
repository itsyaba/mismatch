# Mismatch

Your privacy policy says one thing. Mismatch checks what your site does.

Built for the **AI Agents for Founders Challenge — HETIC 2026**.

## Who it is for

A student founder with a live landing page, a cookie banner they installed from a tutorial and a privacy policy they adapted from a template. They have never checked whether the three agree.

## What it does

1. The founder gives the address of their landing page and confirms it is theirs.
2. While the scan runs, the founder **commits a prediction**: what loads before a click, what still runs after refusing, whether the policy names every tool, whether refusing takes one click.
3. The agent loads the page three times in fresh browser profiles (no click, after clicking refuse, after clicking accept) and records every request to another company and every cookie.
4. It finds the site's privacy policy and picks out its statements about tracking and consent. Every statement shown is cut from the policy text by position, so the founder reads the policy's own words.
5. Fixed rules set the recordings beside the statements. Each difference is shown in three columns: **You said / Your policy says / Your site did**.
6. The founder decides what to do about the two or three differences that matter most, with a written reason, and downloads a decision record. Anything they skip is listed as "Not reviewed".

Mismatch gives no verdict and no score. It does not say whether a site meets the law.

## Run it

Requires Node 22 or later and pnpm.

```bash
pnpm install
pnpm exec playwright install chromium
cp .env.example .env.local   # optional: add free-tier keys
pnpm dev
```

Open http://localhost:3000. The two sample sites work with no keys at all.

| Command | What it does |
|---|---|
| `pnpm dev` | Run the app locally |
| `pnpm test` | Unit and browser tests (Vitest) |
| `pnpm typecheck` / `pnpm lint` | Static checks |
| `pnpm scan <url>` | Scan one site from the command line |
| `pnpm build-cache` | Regenerate the saved runs for the two sample sites |

### Free model keys (optional)

Any one of these is enough. All are free tiers; no paid model is used anywhere.

| Variable | Provider |
|---|---|
| `GROQ_API_KEY` | Groq |
| `GEMINI_API_KEY` | Google AI Studio |
| `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN` | Cloudflare Workers AI |
| `OPENROUTER_API_KEY` | OpenRouter free models |

With no key, or when every provider fails, the agent finds policy statements with fixed word patterns instead and says so on screen.

## Documents

- [Architecture](docs/architecture.md)
- [Human judgment](docs/human-judgment.md)
- [Responsible AI](docs/responsible-ai.md)
- [AI disclosure](docs/ai-disclosure.md)
- [Time-saved report](docs/time-saved-report.md) and the [stopwatch protocol](docs/stopwatch-protocol.md) behind it
- [Kill tests](docs/kill-tests.md): what was checked before building
- [Milestones](MILESTONES.md): what is done and what still needs a person

## Limits

- One visit to one page, from one location. Other pages, logged-in areas and visitors in other countries may see something different.
- Tools are recognised from a fixed list of 57 common services. Requests it cannot identify are listed separately and not counted.
- Some sites block automated browsers. Mismatch reports that it could not finish; it does not guess.
- This is not legal advice.
