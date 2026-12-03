# Mismatch — milestones

Deadline: **18 December 2026, 17:00 Paris time** (Devpost's clock shows a later hour; treat 17:00 as binding).

Status key: `done` · `in progress` · `to do` · `needs a person` (cannot be done by the coding agent).

| # | Milestone | Status |
|---|---|---|
| 1 | Foundation | done |
| 2 | Scanning engine | done |
| 3 | Policy reading | done |
| 4 | Evidence pipeline and API | done |
| 5 | Interface | done |
| 6 | Fix plan | done |
| 7 | Reliability and run details | done |
| 8 | Submission documents | done |
| 9 | Deployment | needs a person |
| 10 | Real-model check | needs a person |
| 11 | Stopwatch test with real founders | needs a person |
| 12 | Video and Devpost page | needs a person |

---

## 1. Foundation — done

- [x] Next.js app with TypeScript, pnpm, Vitest, ESLint
- [x] Shared types in `src/lib/types.ts`
- [x] `.env.example` with free-provider key names only

**Done when:** `pnpm test`, `pnpm typecheck` and `pnpm lint` pass on a fresh clone.

## 2. Scanning engine — done

- [x] Tracker list of 57 common vendors and a rule-based classifier (`src/lib/trackers`)
- [x] Consent-button finder: known consent tools, then English and French button texts, including shadow DOM and frames (`src/lib/observe/banner.ts`)
- [x] Three passes in fresh browser profiles: no click, after refuse, after accept (`src/lib/observe/observe.ts`)
- [x] Per-pass time limit, tolerant loading, in-page click fallback, automated-visitor-check detection
- [x] Two seeded demo sites: `/demo/leaky/` (known defects) and `/demo/careful/` (none)
- [x] `pnpm scan <url>` command-line check
- [x] Kill test on real sites recorded in `docs/kill-tests.md` (4 of 4 rendered banners operated)

**Done when:** the demo-site tests pass and real banners are operated. Both hold.

## 3. Policy reading — done

- [x] When no model answers, statements are found with fixed word patterns and labelled as such (`findClaimsByRules`)
- [x] Find the privacy policy link, English or French (`src/lib/policy/find.ts`)
- [x] Search the policy for vendor names and aliases without a model (`src/lib/policy/vendors.ts`)
- [x] Free-provider chain: Groq → Gemini → Cloudflare Workers AI → OpenRouter, with a budget of 4 calls and about 12,000 tokens per run (`src/lib/llm`)
- [x] Statement extraction with a word-for-word quote check; anything not found in the policy is discarded and counted (`src/lib/policy/claims.ts`, `verify.ts`)

**Done when:** an invented quote never reaches the result, and a run with no working provider still completes. Both are tested.

## 4. Evidence pipeline and API — done

- [x] Fixed-rule matcher, at most one row per rule (`src/lib/match/match.ts`)
- [x] `runScan` pipeline (`src/lib/scan.ts`)
- [x] `POST /api/scan` with ownership confirmation, private-address guard and a 10-minute result cache
- [x] Saved runs for the two demo sites (`src/data/cache`), produced by `pnpm build-cache`

**Done when:** a live scan and both sample runs return evidence rows through the API. Verified locally.

## 5. Interface — done (rebuilt 3 Dec after the first version was rejected as plain, text-heavy and confusing)

- [x] Dark theme, one accent colour for "data leaving the site", Bricolage Grotesque + Geist
- [x] Home: address field, sample scan, animated map of a sample site
- [x] Live scan: three browser windows with real screenshots and tools appearing as they load (streamed from the API)
- [x] One optional guess while the scan runs
- [x] Report: one headline number, map of companies with a three-position consent switch, screenshot per visit
- [x] Findings in one plain sentence each: policy quote by offset, proof, fix steps with a copyable snippet, "Your call"
- [x] Every tool as a card, with a table to copy into the policy
- [x] Works at 375 px, reduced motion respected

**Done when:** the sample scan can be walked from address to downloaded plan with no console errors at desktop and phone widths. Verified with a scripted walk at 1440 px and 375 px; not yet checked by a person with a keyboard or screen reader.

## 6. Fix plan — done

- [x] `buildPlan` produces Markdown grouped by the founder's calls, with fix checklists, snippets, policy quotes and the tools table
- [x] Download button in the report
- [x] Tests, including that no ruling words appear

**Done when:** the downloaded file for the sample reads as a usable to-do list.

## 7. Reliability and run details — done

- [x] Run details panel: provider, model and tokens per call, cached or fresh, discarded statements, pass errors
- [x] Where the scan ran from is stated in the result
- [x] `next build` succeeds

**Done when:** a judge can see what the agent spent and what failed without opening the code.

## 8. Submission documents — done

- [x] `README.md`: what it does, install, free keys, run, test
- [x] `docs/architecture.md` with a diagram
- [x] `docs/ai-disclosure.md` (models, plans, calls per run, and that Claude Code was used to build it)
- [x] `docs/human-judgment.md`
- [x] `docs/responsible-ai.md`
- [x] `docs/stopwatch-protocol.md`
- [x] `docs/time-saved-report.md` as a template; numbers go in only after real people are timed

**Done when:** every mandatory Devpost item has a file, with nothing invented.

## 9. Deployment — needs a person

- [ ] Create a Vercel Hobby project from this repo, region Paris (`cdg1`) so European consent banners appear
- [ ] Add free provider keys as environment variables
- [ ] Confirm a sample run and one live scan on the deployed address; record the function duration
- [ ] If the browser cannot run there, use the documented fallback (sample runs live, real scans run locally)

## 10. Real-model check — needs a person

- [ ] Put a free Groq or Gemini key in `.env.local`
- [ ] Run `pnpm build-cache` so the saved demo runs include policy statements
- [ ] Hand-label statements in ten real policies and compare with the model's output (kill test 5)
- [ ] Read the real rate limits off the provider consoles and correct `docs/ai-disclosure.md`

## 11. Stopwatch test with real founders — needs a person

- [ ] Recruit 3 to 5 student founders with a live site
- [ ] Follow `docs/stopwatch-protocol.md`; allow free scanners in the manual condition
- [ ] Enter the measured times in `docs/time-saved-report.md`

## 12. Video and Devpost page — needs a person

- [ ] At least one more enrolled student on the team (the rules require 2 to 4)
- [ ] 3-minute video showing a complete run including the checkpoint
- [ ] Devpost page in English with the documents above
- [ ] Repeat the duplicate-entry search on 10 and 16 December
