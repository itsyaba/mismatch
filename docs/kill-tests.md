# Kill tests

The research report lists seven tests that end the idea if they fail. Results so far.

## 1. Does a free tool already do this? — survives, narrowly (2 Dec 2026)

Checked from the tools' own pages; none was run.

| Tool | Free | Refuse path tested | Compares policy text with behaviour | Fix list | Score |
|---|---|---|---|---|---|
| GDPR Fix (gdprfix.eu) | 3 scans with sign-in; details and fixes €3 per scan | Yes | Yes, in its sample report | Paid | 0–100 |
| SiteVerdict (Apify) | No, about $0.15–0.40 per site | Yes | Yes, English keyword rules | Partly | Risk level |
| GDPRChecker | Preview only; evidence €9.90 | Mentioned | Not clearly stated | Partly | Risk level |
| Tabkeel | Yes | No | Only "we do not share" promises | No | No |
| SitePrivacyScore | Yes | Not stated | Keyword check | No | Not stated |

The idea exists commercially. What none of them does: free end to end, no score or verdict, and the founder's own prediction checked against the observation. Still to do by a person: run GDPR Fix and Tabkeel by hand on three student sites.

## 4 and 7. Headless browser and banner handling — passes locally (2 Dec 2026)

`pnpm scan <url>` from a laptop, three parallel passes, default limits.

| Site | Banner | Refuse clicked | Accept clicked | Seconds | Note |
|---|---|---|---|---|---|
| hetic.net | found | "Continuer sans accepter →" | "J'accepte" | 19 | |
| qonto.com | found | "Continue without agreeing →" | "Accept" | 30 | |
| hubspot.com | found | "Decline All" | "Accept All" | 34 | needed the in-page click fallback |
| doctolib.fr | found | "REFUSER" | "ACCEPTER" | 21 | |
| lemonde.fr | not shown | – | – | 19 | no banner rendered for this visitor |
| stripe.com | not shown | – | – | 19 | no banner rendered for this visitor |
| bbc.com | not shown | – | – | 40 | no banner rendered for this visitor |
| epitech.eu, alan.com, malt.fr, posthog.com | not shown | – | – | 11–31 | |
| decathlon.fr | – | – | – | 4 | automated-visitor check; reported as an error |

Every banner that was rendered was operated (4 of 4). Open points:

- **Location matters.** Several sites show a banner only to visitors in Europe. These runs were made from the developer's own connection, and where it sits was not checked. The deployed scanner should run from a European region, and the result should say where it ran from.
- **Not yet run on a free host.** This only shows the engine works on a laptop. Running it inside a free serverless function is still untested.
- **A request is not proof of tracking.** A tag manager request shows a loader ran, not what it loaded. The interface must say what was observed and leave the conclusion to the founder.
- Sites behind an automated-visitor check cannot be scanned. Small founder sites rarely have one.

## Not yet run

2 (manual baseline with a stopwatch), 3 (duplicate entries, repeat on 10 and 16 Dec), 5 (extraction quality on real policies), 6 (do testers' sites have anything to find).
