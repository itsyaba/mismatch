# AI disclosure

## Models used by the product at run time

All are free tiers reached through an OpenAI-compatible endpoint. The chain tries them in this order and stops at the first that answers.

| Order | Provider | Default model | Plan |
|---|---|---|---|
| 1 | Groq | `openai/gpt-oss-120b` | Free tier |
| 2 | Google AI Studio | `gemini-flash-lite-latest` | Free tier |
| 3 | Cloudflare Workers AI | `@cf/openai/gpt-oss-20b` | Free allocation |
| 4 | OpenRouter | `openrouter/free` | Free models |

Model names can be changed with environment variables (`.env.example`).

**The model does one job:** read the tracking and consent sentences of a privacy policy and return which sentences make which kind of statement. It does not name tools, compare evidence, rank anything or advise.

**Per scan:** normally 1 call. Hard limits in code: 4 calls, 12,000 tokens in total, 6,000 per request (`src/lib/llm/chain.ts`). The run details panel shows the provider, model and token counts of each call.

**Not yet measured:** real token counts and rate limits on live keys. So far the model path has been exercised only with test doubles, and the saved sample runs were produced without a model. These figures must be filled in from a real run before submission:

| Figure | Value |
|---|---|
| Tokens per scan (median of 10 real policies) | _to be measured_ |
| Provider that answered | _to be measured_ |
| Statements discarded by the quote check | _to be measured_ |

## AI used to build the product

The code, tests and these documents were written with **Claude Code (Anthropic)**, a paid coding assistant, directed and reviewed by the team. The idea research also used it. Claude is not called by the product at run time.

## Other third-party components

Playwright and Chromium (browser automation), Next.js and React (interface), Zod (validation). The tracker list was compiled by hand from the vendors' public documentation.
