# Responsible AI

## What could go wrong, and what was done about it

| Risk | Measure |
|---|---|
| The model invents or rewords a policy statement | Every quote is searched for in the fetched policy text. If it is not there, it is discarded and counted. The screen shows the policy's text cut by position, never the model's output. |
| The founder treats the output as a legal clearance | No verdict, no score, no "compliant". Every screen and the record say this is one visit to one page and not legal advice. One of the four decisions is "Take it to a professional". |
| The founder accepts findings without thinking | The founder guesses before the result, makes the call on every finding, and undecided findings are recorded as "Not decided yet". See [human-judgment.md](human-judgment.md). |
| The tool is used to scan someone else's site | The start page says to scan only sites you own or may test. The scan does only what any visitor's browser does: load one public page three times and click the cookie banner. |
| The scanner is pointed at internal addresses | Private, loopback and link-local addresses and non-http schemes are refused before a browser starts (`src/lib/guard.ts`). |
| A pasted fix breaks the site or does nothing | Snippets are built by code from the script addresses actually seen, each with a "scan again" step to confirm. Tools seen only as a cookie are flagged as such, not given a made-up address. |
| A tool is named wrongly | Tools are named from a fixed, readable list of 57 services. Anything not on the list is shown as unidentified. |
| The result differs by location | The result states where the scan ran from. The deployment should run in an EU region. |
| A clean result is over-read | The clean-result screen says it covers one visit to one page and does not show other pages or other visitors. |

## Data

- No accounts. Nothing the founder types is stored in a database.
- A scan result is held in server memory for ten minutes to avoid repeat scans, then dropped.
- The founder's guess and decisions stay in their browser and in the file they download.
- Screenshots of the scanned page are sent to the founder's browser and kept only with the ten-minute result.
- The model receives only sentences from the site's public privacy policy. It receives nothing about the founder.
- The scanner uses fresh browser profiles and submits no forms.

## Frugality

- One model call per scan in the normal case; the hard limit is 4 calls and 12,000 tokens.
- Only the policy sentences about tracking and consent are sent, not the whole page.
- Everything that can be done with fixed rules is: naming tools, searching for tool names, checking quotes, pairing evidence.
- The product works with no model at all, with reduced statement finding.
- Free-tier and open-weight models only. See [ai-disclosure.md](ai-disclosure.md).

## Known limits

- English and French button texts and policies only.
- Banners that need more than one click to refuse are reported as having no one-click refuse option; the agent does not go into second screens.
- Statement extraction quality on real policies has not yet been measured against hand labels. See MILESTONES.md, item 10.
