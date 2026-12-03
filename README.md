# Mismatch

Your privacy policy says one thing. Mismatch checks what your site does.

Built for the **AI Agents for Founders Challenge — HETIC 2026**.

## Who it is for

A student founder with a live landing page, a cookie banner they installed from a tutorial and a privacy policy they adapted from a template. They have never checked whether the three agree.

## What it does

1. The founder pastes the address of their landing page.
2. The agent opens the page in three fresh browsers at once (touching nothing, after clicking refuse, after clicking accept). The founder **watches it live**: real screenshots of their page, and each tracking tool appearing the moment it loads.
3. While it runs, the founder makes one guess: how many companies get data before a visitor clicks.
4. The report opens with one number, then a map of the companies receiving data with a three-position switch for the visitor's choice. Flipping it shows what refusing and accepting really change.
5. Each finding is one plain sentence with the proof (script address, cookie), the sentence of the founder's own policy it contradicts (cut from the policy text by position, never rewritten), and a fix written from the scripts found on the page.
6. The founder makes the call on each finding (fix it, keep it on purpose, or get advice) and downloads a fix plan with the snippets and a tools table for their policy.

Mismatch gives no legal ruling and no score. It reports what one visit to one page recorded.

## Run it

Requires Node 22 or later and pnpm.

```bash
git clone https://github.com/itsyaba/mismatch.git
cd mismatch
pnpm install
pnpm exec playwright install chromium
cp .env.example .env.local   # optional: add free-tier keys
pnpm dev
```

Open http://localhost:3000. The sample scan works with no keys at all. It is a real scan of a seeded page served by the app itself.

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

## How it is built

- **Scanner**: Playwright opens the page in three separate browser profiles and records every request and cookie. Events and screenshots stream to the page as they happen.
- **Tracker list**: 57 common services matched by fixed rules, no model involved.
- **Policy reader**: finds the privacy policy (English or French) and pulls out its statements. A free model does the reading when a key is present; every quote is checked word for word against the policy text and dropped if it is not there.
- **Matcher and fixes**: fixed rules pair what the site did with what the policy says, and write the fix from the scripts seen on the page. No model decides a finding.
- **Stack**: Next.js 16, React 19, TypeScript, CSS modules, Motion, Vitest.

The diagram is in [docs/architecture.md](docs/architecture.md).

## Status

Working locally: scanner, policy reader, live scan view, report and fix plan, with 86 passing tests. Not done yet: public deployment, a run with a real free model key, and the timed test with student founders. [MILESTONES.md](MILESTONES.md) has the full list. No time-saved figure is claimed until people have been timed.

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
