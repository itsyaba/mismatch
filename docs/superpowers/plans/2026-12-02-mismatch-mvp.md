# Mismatch MVP Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A founder pastes their landing-page URL, commits what they believe the site does, and gets a three-column view (what you said / what your policy says / what your site did) of where the site's real tracking contradicts its own privacy policy, then rules on the worst rows and exports a decision record.

**Architecture:** One Next.js app. A server route runs a headless Chromium through three fresh-context passes (no click, after refuse, after accept) and records requests and cookies. A hand-built tracker list classifies them deterministically. The policy page is fetched as text; a free-tier LLM extracts typed claims as quotes, and code keeps only quotes that exist verbatim in the policy. A deterministic matcher builds evidence rows. No database: the result is one JSON object held by the client; demo-site results are committed JSON files.

**Tech Stack:** Next.js (App Router) + TypeScript, pnpm, Vitest, `playwright-core` + `@sparticuz/chromium` (serverless) / `playwright` (local), Zod, plain CSS modules. LLMs over plain `fetch` to OpenAI-compatible endpoints (Groq, Gemini, OpenRouter) and Cloudflare Workers AI.

**Spec:** `docs/research-report.md` — sections "The pick", "The smallest journey", "Three free providers", "A stopwatch test".

## Global Constraints

- Runtime models: free tier or open-weight only. No paid key anywhere in code, env examples or docs.
- Per-run budget, enforced in code: at most 4 model calls, about 12,000 tokens total, every single request under 6,000 tokens.
- The UI never shows the words "compliant", "non-compliant", a score, a grade or a verdict.
- The UI never renders model-written quote text: quotes are rendered from the fetched policy by character offset.
- No chat interface. No accounts. No saved history. No scanning without the "this is my site" attestation.
- Model IDs come from env vars with defaults; never hard-code a model ID inside logic.
- No secrets in the repo: `.env.local` is git-ignored, `.env.example` holds names only.
- Commits: plain messages, no co-author or tool attribution lines. Local commits only; never push.
- Copy rules (Fuad's guide): no gradients, no emoji, no decorative badges, no glass effects, no hype words ("seamless", "next-generation", "revolutionise"). One accent colour; colour only carries meaning (pass timing, decision state).
- Interface language: English. Policy text may be English or French.

## Review Focus

1. **Site blocks or stalls the headless browser** (bot wall, never reaches network idle): each pass has a 25 s cap; the scan returns what it got with `passes[n].error` set, and the UI shows "This pass did not finish" on that pass, not an empty "nothing loaded". Test in Task 3.
2. **Model returns a paraphrased or invented quote:** the claim is dropped and counted in `policy.droppedClaims`; the UI shows "N extracted statements were discarded because they did not appear word-for-word in your policy". Test in Task 6.
3. **Every provider is rate-limited or has no key:** the scan still completes in rules-only mode with `policy.mode = "rules-only"`; vendor-mention rows still work; the UI says the policy was not parsed and shows the raw policy text. Test in Task 5 and Task 8.
4. **URL points at a private or non-http target** (`http://localhost`, `file://`, `10.0.0.5`, `169.254.169.254`): rejected with 400 before any browser launch. Test in Task 8.
5. **Site has no consent banner, or no refuse button on the first layer:** the refuse pass is recorded as `interaction: "not-found"` and becomes its own evidence row; it must not be reported as "nothing loaded after refusal". Test in Task 3 and Task 7.

---

### Task 1: Scaffold and shared types

**Files:**
- Create: Next.js app at repo root (`pnpm create next-app . --ts --app --src-dir --no-tailwind --eslint --use-pnpm --no-import-alias` then set alias `@/*` → `src/*`)
- Create: `vitest.config.ts`, `.env.example`, `src/lib/types.ts`
- Test: `src/lib/types.test.ts`

**Interfaces:**
- Produces (all exported from `src/lib/types.ts`):

```ts
export type PassName = "no-click" | "after-refuse" | "after-accept";
export type Category = "analytics" | "advertising" | "session-replay" | "social" | "tag-manager" | "cdn" | "fonts" | "payment" | "support" | "unknown";
export const NON_ESSENTIAL: Category[]; // analytics, advertising, session-replay, social, tag-manager
export interface RequestObs { url: string; host: string; resourceType: string; atMs: number; thirdParty: boolean; vendor: string | null; category: Category; }
export interface CookieObs { name: string; domain: string; thirdParty: boolean; vendor: string | null; category: Category; }
export interface PassResult { pass: PassName; interaction: "none" | "clicked" | "not-found"; clickedLabel?: string; requests: RequestObs[]; cookies: CookieObs[]; error?: string; }
export interface Observation { url: string; finalUrl: string; scannedAt: string; bannerDetected: boolean; passes: PassResult[]; }
export type ClaimType = "no-tracking" | "tracking-only-after-consent" | "no-third-party-sharing" | "uses-analytics" | "uses-advertising" | "can-refuse";
export interface Claim { type: ClaimType; start: number; end: number; } // offsets into PolicyDoc.text
export interface PolicyDoc { url: string | null; text: string; mode: "llm" | "rules-only" | "not-found"; claims: Claim[]; droppedClaims: number; vendorsMentioned: string[]; }
export type RuleId = "pre-consent-tracking" | "tracking-after-refusal" | "no-refuse-option" | "vendor-not-in-policy" | "policy-not-found";
export interface EvidenceRow { id: string; rule: RuleId; highStakes: boolean; vendor: string | null; observed: { pass: PassName; requests: RequestObs[]; cookies: CookieObs[] } | null; against: Claim[]; covering: Claim[]; note: string; }
export interface LlmCall { step: string; provider: string; model: string; inputTokens: number; outputTokens: number; ok: boolean; error?: string; }
export interface ScanResult { observation: Observation; policy: PolicyDoc; rows: EvidenceRow[]; usage: LlmCall[]; cached: boolean; }
export type Belief = "nothing" | "analytics" | "ads-or-more" | "not-sure";
export interface Commitment { beforeClick: Belief; afterRefuse: Belief; policyNamesAllTools: "yes" | "no" | "not-sure"; oneClickRefuse: "yes" | "no" | "not-sure"; }
export type DecisionChoice = "remove" | "gate-behind-consent" | "change-policy" | "take-to-professional";
export interface Decision { rowId: string; choice: DecisionChoice; reason: string; }
```

- [ ] **Step 1:** Scaffold the app, add `vitest`, `zod`, `playwright`, `playwright-core`, `@sparticuz/chromium`; add scripts `test` (`vitest run`) and `typecheck` (`tsc --noEmit`).
- [ ] **Step 2:** Write `src/lib/types.ts` exactly as above; `types.test.ts` asserts `NON_ESSENTIAL` contains `"analytics"` and not `"cdn"`.
- [ ] **Step 3:** `.env.example` with names only: `GROQ_API_KEY`, `GROQ_MODEL`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_MODEL`, `OPENROUTER_API_KEY`, `OPENROUTER_MODEL`.
- [ ] **Step 4:** Run `pnpm test && pnpm typecheck`. Expected: 1 test passes, no type errors.
- [ ] **Step 5:** Commit `chore: scaffold app and shared types`.

### Task 2: Tracker list and classifier

**Files:**
- Create: `src/lib/trackers/list.ts`, `src/lib/trackers/classify.ts`
- Test: `src/lib/trackers/classify.test.ts`

**Interfaces:**
- Produces: `TRACKERS: { vendor: string; category: Category; hosts: string[]; cookiePrefixes: string[]; aliases: string[] }[]` (at least 40 common vendors: Google Analytics, Google Tag Manager, Google Ads/DoubleClick, Meta Pixel, TikTok, LinkedIn Insight, X/Twitter, Hotjar, Microsoft Clarity, Mixpanel, Segment, Amplitude, PostHog, Plausible, Matomo, Intercom, Crisp, HubSpot, Stripe, YouTube, Vimeo, Google Fonts, Cloudflare, jsDelivr, …).
- Produces: `classifyHost(host: string): { vendor: string | null; category: Category }`, `classifyCookie(name: string, domain: string): { vendor: string | null; category: Category }`, `isThirdParty(host: string, siteHost: string): boolean` (compare registrable domains; `www.a.com` and `cdn.a.com` are first party).

- [ ] **Step 1:** Failing tests: `classifyHost("www.google-analytics.com")` → `{vendor:"Google Analytics",category:"analytics"}`; `classifyHost("region1.google-analytics.com")` same (suffix match); `classifyHost("example.org")` → `{vendor:null,category:"unknown"}`; `classifyCookie("_ga_ABC123","example.com").vendor` → `"Google Analytics"`; `classifyCookie("_fbp",".example.com").category` → `"advertising"`; `isThirdParty("cdn.shop.co.uk","www.shop.co.uk")` → `false`; `isThirdParty("connect.facebook.net","shop.com")` → `true`.
- [ ] **Step 2:** Run `pnpm vitest run src/lib/trackers` — expect failures.
- [ ] **Step 3:** Implement. Registrable domain: last two labels, or last three when the second-level label is one of `co, com, org, net, gov, ac, edu` under a two-letter TLD.
- [ ] **Step 4:** Run tests — expect pass. Commit `feat: tracker list and classifier`.

### Task 3: Observation engine and seeded demo sites (kill test: headless browser)

**Files:**
- Create: `src/lib/observe/browser.ts`, `src/lib/observe/banner.ts`, `src/lib/observe/observe.ts`
- Create: `public/demo/leaky/index.html`, `public/demo/leaky/privacy.html`, `public/demo/careful/index.html`, `public/demo/careful/privacy.html`, `public/demo/banner.js`
- Create: `scripts/scan.ts` (CLI: `pnpm scan <url>` prints a per-pass summary)
- Test: `src/lib/observe/banner.test.ts`, `src/lib/observe/observe.test.ts`

**Interfaces:**
- Consumes: `classifyHost`, `classifyCookie`, `isThirdParty` (Task 2); types (Task 1).
- Produces: `launchBrowser(): Promise<Browser>` — uses `@sparticuz/chromium` when `process.env.VERCEL` is set, otherwise local Playwright Chromium.
- Produces: `findConsentButton(page: Page, intent: "accept" | "refuse"): Promise<{ locator: Locator; label: string } | null>` — tries known consent-tool selectors first (OneTrust `#onetrust-accept-btn-handler` / `#onetrust-reject-all-handler`, Cookiebot `#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll` / `#CybotCookiebotDialogBodyButtonDecline`, Didomi `#didomi-notice-agree-button` / `#didomi-notice-disagree-button`, Axeptio, Tarteaucitron `#tarteaucitronPersonalize2` / `#tarteaucitronAllDenied2`, Complianz, CookieYes, Iubenda, Klaro, Osano), then visible `button, a, [role=button]` whose trimmed text matches the label lists. Accept labels: `accept, accept all, allow all, i agree, agree, got it, ok, tout accepter, accepter, j'accepte, autoriser`. Refuse labels: `reject, reject all, decline, refuse, deny, only necessary, necessary only, continue without accepting, tout refuser, refuser, continuer sans accepter, je refuse`. Searches the main frame and child frames.
- Produces: `observeSite(url: string, opts?: { passTimeoutMs?: number }): Promise<Observation>` — three passes, each in a fresh browser context (no shared storage), `passTimeoutMs` default 25000: goto, wait for load + 3 s settle, (for refuse/accept) click the button then wait 3 s, then collect requests (deduplicated by host + path, capped at 300) and cookies. `bannerDetected` is true when either button was found.

**Demo sites (synthetic, built by us):**
- `leaky`: loads Google Tag Manager, Meta Pixel and Hotjar script URLs immediately on page load, has a banner with accept and refuse buttons, and refusing changes nothing. Its policy says, verbatim: "We do not use any tracking technologies until you give your consent." and "We never share your data with third parties." and names only Google Analytics.
- `careful`: loads nothing third-party until accept; accept injects a Plausible script; its policy names Plausible and says analytics run only after consent.

- [ ] **Step 1:** Failing `banner.test.ts` using `page.setContent` with (a) a OneTrust-id button, (b) a plain `<button>Tout refuser</button>`, (c) a page with no banner: expect label match for (a) and (b) on the right intent and `null` for (c).
- [ ] **Step 2:** Failing `observe.test.ts` that starts a local static server over `public/` on a random port and stubs third-party hosts with `context.route` so tests need no internet. Assertions on `leaky`: `passes[0].interaction === "none"`; `passes[0].requests` includes vendors `"Google Tag Manager"`, `"Meta Pixel"`, `"Hotjar"`; `passes[1].interaction === "clicked"` and still includes `"Meta Pixel"`. On `careful`: `passes[0].requests.filter(r => r.thirdParty)` is empty; `passes[2]` includes `"Plausible"`. On a bannerless page: `passes[1].interaction === "not-found"`. On a route that never responds with `passTimeoutMs: 2000`: `passes[0].error` is set and the promise resolves.
- [ ] **Step 3:** Implement the three modules and the demo sites. Run tests — expect pass.
- [ ] **Step 4 (kill test, real internet):** `pnpm scan` against five real public sites with different consent tools. Record in `docs/kill-tests.md`: site, banner found, refuse clicked, third parties per pass, seconds taken. Kill condition from the spec: the agent fails to operate most banners.
- [ ] **Step 5:** Commit `feat: three-pass observation engine and demo sites`.

### Task 4: Policy discovery and vendor mentions

**Files:**
- Create: `src/lib/policy/find.ts`, `src/lib/policy/vendors.ts`
- Test: `src/lib/policy/find.test.ts`, `src/lib/policy/vendors.test.ts`

**Interfaces:**
- Produces: `findPolicyUrl(page: Page): Promise<string | null>` — first link whose text or href matches `privacy|confidentialit|données personnelles|data protection|cookie policy|politique de cookies`, preferring privacy over cookie; falls back to probing `/privacy`, `/privacy-policy`, `/politique-de-confidentialite`.
- Produces: `fetchPolicyText(page: Page, policyUrl: string): Promise<string>` — navigates in the already-open browser, returns `document.body.innerText` with whitespace runs collapsed to single spaces, capped at 60,000 characters.
- Produces: `findVendorMentions(text: string): string[]` — case-insensitive search of each `TRACKERS[].vendor` and `aliases`; returns vendor names found.

- [ ] **Step 1:** Failing tests: on the `leaky` demo, `findPolicyUrl` ends with `/demo/leaky/privacy.html`; `fetchPolicyText` contains `"We never share your data with third parties."`; `findVendorMentions("We use Google Analytics and the Facebook pixel")` → includes `"Google Analytics"` and `"Meta Pixel"`; a page with no policy link → `null`.
- [ ] **Step 2:** Implement, run tests, commit `feat: policy discovery and vendor mentions`.

### Task 5: LLM provider chain with budget

**Files:**
- Create: `src/lib/llm/providers.ts`, `src/lib/llm/chain.ts`
- Test: `src/lib/llm/chain.test.ts`

**Interfaces:**
- Produces: `interface Provider { name: string; model: string; available(): boolean; complete(system: string, user: string): Promise<{ text: string; inputTokens: number; outputTokens: number }> }`
- Produces: `defaultProviders(env = process.env): Provider[]` in order Groq → Gemini → Cloudflare → OpenRouter. Defaults: `GROQ_MODEL=openai/gpt-oss-120b`, `GEMINI_MODEL=gemini-flash-lite-latest`, `CLOUDFLARE_MODEL=@cf/openai/gpt-oss-20b`, `OPENROUTER_MODEL=openrouter/free`. A provider is `available()` only when its key is set.
- Produces: `class LlmChain { constructor(providers: Provider[], budget?: { maxCalls: number; maxTokens: number; maxRequestTokens: number }); complete(step: string, system: string, user: string): Promise<string | null>; readonly usage: LlmCall[] }` — defaults `{4, 12000, 6000}`. Estimates request tokens as `ceil(chars / 3.5)`; returns `null` without calling when the request exceeds `maxRequestTokens` or the budget is spent; on a thrown error or HTTP 429/5xx moves to the next provider; records every attempt in `usage`; returns `null` when all fail.

- [ ] **Step 1:** Failing tests with fake providers: first throws 429 → second's text returned and `usage` has 2 entries (`ok:false`, `ok:true`); all throw → `null`; fifth call → `null` and no provider invoked; a 30,000-character prompt → `null` and no provider invoked; no available providers → `null`.
- [ ] **Step 2:** Implement, run tests, commit `feat: free-provider fallback chain with per-run budget`.

### Task 6: Claim extraction and quote verification

**Files:**
- Create: `src/lib/policy/verify.ts`, `src/lib/policy/claims.ts`
- Test: `src/lib/policy/verify.test.ts`, `src/lib/policy/claims.test.ts`

**Interfaces:**
- Consumes: `LlmChain` (Task 5), `findVendorMentions` (Task 4).
- Produces: `locateQuote(text: string, quote: string): { start: number; end: number } | null` — match after normalising both sides (lower-case, straight quotes for curly, collapse whitespace); returns offsets into the original `text`; `null` when the quote is under 15 characters or absent.
- Produces: `selectPassages(text: string, maxChars = 14000): string` — keeps sentences containing consent, cookie, track, analytic, advertis, third part, share, partner, refus, opt out and their French stems (`consentement, traceur, mesure d'audience, publicit, tiers, partag, refus`), with one sentence of context each side, in original order.
- Produces: `extractClaims(text: string, chain: LlmChain): Promise<{ claims: Claim[]; dropped: number; mode: "llm" | "rules-only" }>` — one call (two only when passages exceed one request). The system prompt asks for JSON `{"claims":[{"type": <ClaimType>, "quote": "<exact words copied from the text>"}]}`, tells the model to copy quotes exactly, to return an empty list when unsure, and to answer for English or French text. Parse with Zod; any claim whose quote `locateQuote` cannot find is dropped and counted. Chain returns `null` or JSON fails to parse → `{claims: [], dropped: 0, mode: "rules-only"}`.

- [ ] **Step 1:** Failing `verify.test.ts`: exact quote → correct offsets and `text.slice(start,end)` equals the original wording; quote with curly apostrophe and double spaces still found; paraphrase → `null`; 10-character quote → `null`.
- [ ] **Step 2:** Failing `claims.test.ts` with a fake chain: returns one real and one invented quote → 1 claim, `dropped === 1`, `mode === "llm"`; chain returns `null` → `mode === "rules-only"`; chain returns non-JSON → `mode === "rules-only"`; French policy sentence "Aucun traceur n'est déposé sans votre consentement." survives `selectPassages`.
- [ ] **Step 3:** Implement, run tests, commit `feat: claim extraction with verbatim quote check`.

### Task 7: Matcher

**Files:**
- Create: `src/lib/match/match.ts`
- Test: `src/lib/match/match.test.ts`

**Interfaces:**
- Produces: `buildRows(observation: Observation, policy: PolicyDoc): EvidenceRow[]` — **revised during build: one row per rule, not per vendor (`EvidenceRow.vendors: string[]`, `id` = rule), so the founder rules on two or three rows as the spec requires.** Rules, in this output order:
  1. `pre-consent-tracking` (high stakes): one row per vendor with a `NON_ESSENTIAL` third-party request or cookie in the `no-click` pass. `against` = claims of type `no-tracking` and `tracking-only-after-consent`; `covering` = `uses-analytics` for analytics vendors, `uses-advertising` for advertising vendors.
  2. `tracking-after-refusal` (high stakes): same per vendor for the `after-refuse` pass, only when that pass has `interaction: "clicked"`. `against` adds `can-refuse` claims.
  3. `no-refuse-option` (high stakes): one row when `bannerDetected` and the refuse pass is `not-found`, or when there is no banner and rule 1 produced rows.
  4. `vendor-not-in-policy`: one row per observed non-essential vendor (any pass) absent from `policy.vendorsMentioned`; `against` adds `no-third-party-sharing` claims.
  5. `policy-not-found`: one row when `policy.mode === "not-found"`.
- Requests with `vendor: null` and `thirdParty: true` are grouped into one row per host under rule 1 or 2 with `note` beginning "I'm not sure what this request is for".
- Row `id` is `${rule}:${vendor ?? host ?? "site"}`. A pass with `error` set produces no rule 1 or 2 rows and adds a `note` on the first row saying that pass did not finish.

- [ ] **Step 1:** Failing tests built from literal fixtures: leaky-shaped input → rows for rules 1, 2 and 4 with Meta Pixel in each, `against` non-empty on rule 1, all rule 1–2 rows `highStakes`; careful-shaped input → zero rows; bannerless site with pre-consent trackers → a `no-refuse-option` row; refuse pass `not-found` → no `tracking-after-refusal` rows; `mode: "not-found"` → a `policy-not-found` row; unknown third-party host → note starts with "I'm not sure".
- [ ] **Step 2:** Implement, run tests, commit `feat: deterministic evidence matcher`.

### Task 8: Scan pipeline, API route, cache and sample mode

**Files:**
- Create: `src/lib/scan.ts`, `src/lib/guard.ts`, `src/app/api/scan/route.ts`, `scripts/build-cache.ts`, `src/data/cache/leaky.json`, `src/data/cache/careful.json`
- Test: `src/lib/guard.test.ts`, `src/lib/scan.test.ts`

**Interfaces:**
- Produces: `assertPublicHttpUrl(raw: string): Promise<URL>` — throws `GuardError` for non-http(s) schemes, `localhost`, hostnames resolving to loopback, private (10/8, 172.16/12, 192.168/16), link-local (169.254/16) or unique-local IPv6 addresses.
- Produces: `runScan(url: string, deps?: { chain?: LlmChain }): Promise<ScanResult>` — observe → find and fetch policy (inside the first pass's browser) → vendor mentions → extract claims → build rows. `maxDuration` for the route: 120 s.
- Produces: `POST /api/scan` body `{ url: string; attested: boolean } | { sample: "leaky" | "careful" }`. Sample → returns the committed JSON with `cached: true`. Missing `attested: true` → 400 `{error:"attestation-required"}`. Guard failure → 400 `{error:"url-not-allowed"}`. Otherwise `runScan`. An in-memory map caches results per normalised URL for 10 minutes.
- `scripts/build-cache.ts` runs `runScan` against the local demo sites and writes the two JSON files (`pnpm build-cache`).

- [ ] **Step 1:** Failing `guard.test.ts`: rejects `file:///etc/passwd`, `http://localhost:3000`, `http://127.0.0.1`, `http://10.0.0.5`, `http://169.254.169.254/latest/meta-data`, `ftp://x.com`; accepts `https://example.com`.
- [ ] **Step 2:** Failing `scan.test.ts` against the local static server with a fake chain: leaky → `rows.length > 0` and `policy.mode === "llm"`; with a chain that always returns `null` → `policy.mode === "rules-only"` and `vendor-not-in-policy` rows still present.
- [ ] **Step 3:** Implement; generate the two cache files; run tests; commit `feat: scan pipeline, guarded API and cached sample runs`.

### Task 9: Interface — commit, evidence, decisions, recap

**Files:**
- Create: `src/app/page.tsx`, `src/app/globals.css`, `src/components/UrlForm.tsx`, `src/components/CommitForm.tsx`, `src/components/EvidenceRow.tsx`, `src/components/PolicyQuote.tsx`, `src/components/DecisionPanel.tsx`, `src/components/Recap.tsx`, `src/components/RunDetails.tsx`, `src/lib/recap.ts`
- Test: `src/lib/recap.test.ts`

**Interfaces:**
- Consumes: `ScanResult`, `Commitment`, `Decision`, `POST /api/scan`.
- Produces: `compareCommitment(c: Commitment, r: ScanResult): { question: string; youSaid: string; siteDid: string; differs: boolean }[]` — four entries, one per commitment field, derived only from `observation` and `policy.vendorsMentioned` (never from model claims).

**Screens (one page, four states):**
1. **Start:** URL field, checkbox "This is my site, or I have its owner's agreement to scan it", button "Scan my site", and two text links "Try the sample site with problems" / "Try the sample site without problems".
2. **Commit (shown while the scan runs):** four questions from `Commitment`, radio buttons, then "Show me what my site did". The button is enabled once all four are answered; if the scan is still running it reads "Still loading your site…".
3. **Evidence:** the recap line first ("Your prediction differed from the site in N places"), then high-stakes rows open and the rest collapsed under "Other things I noticed". Each row is three columns: **You said** / **Your policy says** (quotes rendered by offset from `policy.text`, each expandable to show the surrounding paragraph; `against` and `covering` both shown, labelled "Cuts against" and "Could cover"; "Your policy says nothing about this" when both are empty) / **Your site did** (pass name, vendor, request URLs with `+N.Ns` timing, cookies). No verdict text.
4. **Decide:** each high-stakes row requires one of the four `DecisionChoice` options and a reason of at least 10 characters. Rows without a decision are listed as "Not reviewed". "Download decision record" is always enabled.
- `RunDetails` (collapsed): provider and model per call, tokens per call, total, whether the result was cached, dropped-claim count, per-pass errors.
- Error states: scan failed, URL not allowed, pass did not finish, rules-only mode (shows raw policy text), policy not found.

- [ ] **Step 1:** Failing `recap.test.ts`: commitment `beforeClick: "nothing"` against a leaky-shaped result → that entry `differs: true` with `siteDid` naming the vendors; against a careful-shaped result → `differs: false`; `"not-sure"` never counts as differing.
- [ ] **Step 2:** Implement `recap.ts`; tests pass.
- [ ] **Step 3:** Build the components and page per the screens above and the Global Constraints copy rules. Layout works at 375 px width (columns stack in the order You said → Policy → Site).
- [ ] **Step 4:** Run the app (`pnpm dev`), walk both sample sites end to end, fix what is broken. Run `pnpm typecheck && pnpm lint`.
- [ ] **Step 5:** Commit `feat: commit-first evidence view and decisions`.

### Task 10: Decision record export

**Files:**
- Create: `src/lib/record.ts`
- Modify: `src/components/DecisionPanel.tsx` (wire the download)
- Test: `src/lib/record.test.ts`

**Interfaces:**
- Produces: `buildRecord(r: ScanResult, c: Commitment, d: Decision[]): string` — Markdown with sections: site and scan time; "What I predicted vs what the site did" (from `compareCommitment`); "Decisions" (row, evidence summary, quoted policy text, choice, reason); "Not reviewed" (every remaining row); "How this was produced" (providers, models, tokens, mode, dropped claims); and the fixed line "This record lists observations and my own decisions. It is not legal advice and does not state that the site complies with any law."

- [ ] **Step 1:** Failing test: a leaky-shaped result with one decision → output contains the decision reason, the verbatim policy quote, a "Not reviewed" section listing the other rows, the fixed line, and no occurrence of "compliant".
- [ ] **Step 2:** Implement, wire the download as `mismatch-record-<host>.md`, run tests, commit `feat: decision record export`.

### Task 11: Deployment and submission documents

**Files:**
- Create: `README.md`, `docs/architecture.md` (Mermaid diagram), `docs/ai-disclosure.md`, `docs/time-saved-report.md`, `docs/human-judgment.md`, `docs/responsible-ai.md`, `docs/stopwatch-protocol.md`, `next.config.ts` changes for `@sparticuz/chromium` (`serverExternalPackages`)

- [ ] **Step 1:** `README.md`: what it does in two sentences, install, env setup with free keys, `pnpm dev`, `pnpm test`, sample mode needing no key.
- [ ] **Step 2:** `docs/ai-disclosure.md`: every provider, model, plan (free tier), role, and tokens/calls per run taken from real `usage` logs of five runs; plus the declaration that Claude Code was used to build the project.
- [ ] **Step 3:** `docs/human-judgment.md` and `docs/responsible-ai.md` from the spec's checkpoint section; limits stated plainly (landing page only, banner tools it cannot operate, English/French only, observations are a snapshot, not legal advice).
- [ ] **Step 4:** `docs/stopwatch-protocol.md` from the spec's stopwatch section; `docs/time-saved-report.md` left as a template with empty result tables — numbers are entered only after real testers are timed.
- [ ] **Step 5:** Deploy to Vercel Hobby (owner's account and free keys required); confirm a sample run and one live scan work on the deployed URL; record the function duration. If Chromium cannot run there, document the fallback (sample mode live, real scans via local run) in the README.
- [ ] **Step 6:** Commit `docs: submission documents and deployment notes`.
