# Architecture

```mermaid
flowchart TD
    F[Founder] -->|address + ownership confirmation| G[Address guard<br/>public http/https only]
    F -->|one guess while the scan runs| C[Guess]
    G --> O[Browser: three fresh profiles<br/>no click / refuse / accept]
    G --> P[Find and fetch the privacy policy]
    O --> T[Tracker list<br/>57 services, fixed rules]
    P --> V[Search policy for tool names<br/>no model]
    P --> L[Free model chain<br/>Groq → Gemini → Cloudflare → OpenRouter<br/>max 4 calls, 12,000 tokens]
    L -->|proposed quotes| Q{Quote found word for word<br/>in the policy?}
    Q -->|yes: keep offsets only| M
    Q -->|no| D[Discard and count]
    L -.->|no provider answered| R[Fixed word patterns]
    R --> M
    T --> M[Matcher: fixed rules,<br/>one row per rule]
    V --> M
    C --> E
    O -.->|live events + screenshots, streamed| LV[Live scan view]
    M --> E[Report: one number, map with consent switch,<br/>findings: Your policy says / Your site did / fix]
    E -->|fix, keep or get advice, per finding| H[Founder decides]
    H --> X[Fix plan .md with snippets<br/>undecided findings listed as Not decided yet]
```

## Where the model is used, and where it is not

| Step | Done by | Why |
|---|---|---|
| Loading the site and clicking the banner | Playwright, fixed selectors and button texts | Must be repeatable |
| Naming a tool from a request or cookie | Fixed list (`src/lib/trackers`) | A wrong name would mislead; a list can be audited |
| Finding statements in the policy | **Free-tier model**, one call | Policies are free prose in two languages |
| Checking each statement exists | Code (`src/lib/policy/verify.ts`) | The model may not invent or reword a quote |
| Pairing recordings with statements | Fixed rules (`src/lib/match`) | The comparison must be explainable |
| Writing the fix snippet | Code (`src/lib/fixes.ts`), from the script addresses seen | A pasted fix must not be invented |
| Deciding what to do | The founder | It is their site and their risk |

The interface never displays text written by the model. A statement is stored as a type plus a start and end position in the fetched policy text, and the screen cuts the words out of that text.

## Failure handling

| What fails | What happens |
|---|---|
| A provider is rate-limited or down | The next provider in the chain is tried |
| All providers fail, or the budget is spent | Statements are found with fixed word patterns; the screen says so |
| The model returns a quote that is not in the policy | It is discarded and counted in the run details |
| One of the three visits times out or meets a bot check | The other visits are still shown, with a notice that the result may be incomplete |
| No policy link is found | A single row says so; nothing is compared |
| The address is private, local or not http(s) | Refused before any browser starts |

## Layout

```
src/lib/observe    three-pass browser scan and consent-button finder
src/lib/trackers   tool list and classifier
src/lib/policy     find policy, name search, statement extraction, quote check
src/lib/llm        provider chain and budget
src/lib/match      fixed-rule matcher
src/lib/report.ts  tools per visit, findings in plain sentences, policy table
src/lib/fixes.ts   fix steps and snippets written from the scripts seen
src/lib/plan.ts    downloadable fix plan
src/app/api/scan   the one endpoint; streams progress, then the result
src/components     home, live scan, report
public/demo        two seeded sample sites
```
