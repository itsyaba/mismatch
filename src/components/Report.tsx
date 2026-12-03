"use client";

import { ArrowCounterClockwise, Check, Copy, DownloadSimple } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState } from "react";
import { fixFor } from "@/lib/fixes";
import { CATEGORY_LABEL, CLAIM_LABEL, PASS_LABEL } from "@/lib/labels";
import { unknownHosts } from "@/lib/match/match";
import { buildPlan, CALL_LABEL } from "@/lib/plan";
import { buildFindings, buildVendors, headline, policyTable, type Finding, type VendorState } from "@/lib/report";
import type { Call, Claim, PassName, ScanResult } from "@/lib/types";
import { Graph } from "./Graph";
import { STATE_LABEL, Switch } from "./Switch";
import s from "./app.module.css";

const CALLS: Call[] = ["fix", "keep", "ask"];

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className={s.copy}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          setTimeout(() => setDone(false), 1600);
        } catch {
          // Clipboard blocked: the text stays selectable on screen.
        }
      }}
    >
      {done ? <Check weight="bold" aria-hidden="true" /> : <Copy aria-hidden="true" />}
      {done ? "Copied" : label}
    </button>
  );
}

/** Words cut from the policy by position, so this is always the policy's own text. */
function Quote({ result, claim }: { result: ScanResult; claim: Claim }) {
  return (
    <figure className={s.quote}>
      <blockquote>
        <mark className={s.mark}>{result.policy.text.slice(claim.start, claim.end)}</mark>
      </blockquote>
      <figcaption>{CLAIM_LABEL[claim.type]}</figcaption>
    </figure>
  );
}

function FindingCard({ finding, result, call, onCall, index }: { finding: Finding; result: ScanResult; call: Call | undefined; onCall: (call: Call) => void; index: number }) {
  const [open, setOpen] = useState(index === 0);
  const fix = useMemo(() => fixFor(finding), [finding]);
  const pass = finding.pass ? result.observation.passes.find((item) => item.pass === finding.pass) : undefined;

  return (
    <motion.article className={s.finding} initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}>
      <header className={s.findingHead}>
        <h3 className={s.findingTitle}>{finding.title}</h3>
        <p className={s.findingDetail}>{finding.detail}</p>
      </header>

      <div className={s.versus}>
        <div className={s.side}>
          <p className={s.sideLabel}>Your policy says</p>
          {result.policy.mode === "not-found" ? (
            <p className={s.sideEmpty}>No policy was found to quote.</p>
          ) : finding.against.length === 0 ? (
            <p className={s.sideEmpty}>Nothing I could find about this.</p>
          ) : (
            finding.against.map((claim) => <Quote key={`${claim.type}-${claim.start}`} result={result} claim={claim} />)
          )}
          {result.policy.url && (
            <a className={s.inlineLink} href={result.policy.url} target="_blank" rel="noreferrer">
              Open the policy
            </a>
          )}
        </div>
        <div className={s.side}>
          <p className={s.sideLabel}>Your site did</p>
          {finding.vendors.length === 0 ? (
            <p className={s.sideEmpty}>{finding.id === "no-refuse-option" ? "No refuse button on the banner's first screen." : "No tools to list."}</p>
          ) : (
            <ul className={s.proof}>
              {finding.vendors.map((vendor) => (
                <li key={vendor.vendor}>
                  <span className={s.proofName}>{vendor.vendor}</span>
                  <span className={s.proofKind}>{CATEGORY_LABEL[vendor.category]}</span>
                  {(vendor.scripts[0] ?? vendor.hosts[0]) && <span className={`${s.mono} ${s.proofUrl}`}>{(vendor.scripts[0] ?? vendor.hosts[0]).replace(/^https?:\/\//, "")}</span>}
                  {vendor.cookies.length > 0 && <span className={s.proofCookie}>cookie {vendor.cookies.slice(0, 3).join(", ")}</span>}
                </li>
              ))}
            </ul>
          )}
          {pass && <p className={s.sideNote}>{PASS_LABEL[pass.pass]}{pass.clickedLabel ? `: "${pass.clickedLabel}"` : ""}</p>}
        </div>
      </div>

      <div className={s.fix}>
        <button type="button" className={s.fixToggle} aria-expanded={open} onClick={() => setOpen(!open)}>
          How to fix it
          <span aria-hidden="true">{open ? "Hide" : "Show"}</span>
        </button>
        <AnimatePresence initial={false}>
          {open && (
            <motion.div className={s.fixBody} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}>
              <ol className={s.steps}>
                {fix.steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              {fix.code && (
                <div className={s.code}>
                  <div className={s.codeBar}>
                    <span>{fix.code.label}</span>
                    <CopyButton text={fix.code.body} label="Copy" />
                  </div>
                  <pre tabIndex={0}>{fix.code.body}</pre>
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className={s.call} role="radiogroup" aria-label={`Your decision on: ${finding.title}`}>
        <span className={s.callLabel}>Your call</span>
        {CALLS.map((option) => (
          <button key={option} type="button" role="radio" aria-checked={call === option} className={call === option ? s.chipOn : s.chip} onClick={() => onCall(option)}>
            {CALL_LABEL[option]}
          </button>
        ))}
      </div>
    </motion.article>
  );
}

export function Report({ result, guess, name, onRestart }: { result: ScanResult; guess: string | null; name?: string; onRestart: () => void }) {
  const vendors = useMemo(() => buildVendors(result), [result]);
  const findings = useMemo(() => buildFindings(result, vendors), [result, vendors]);
  const top = useMemo(() => headline(result, vendors), [result, vendors]);
  const [state, setState] = useState<PassName>("no-click");
  const [calls, setCalls] = useState<Record<string, Call>>({});

  const site = result.observation.finalUrl || result.observation.url;
  const host = name ?? site.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const tracked = vendors.filter((vendor) => vendor.needsConsent);
  const others = vendors.filter((vendor) => !vendor.needsConsent);
  const refuse = result.observation.passes.find((pass) => pass.pass === "after-refuse");
  const accept = result.observation.passes.find((pass) => pass.pass === "after-accept");
  const disabled: PassName[] = [...(refuse?.interaction === "clicked" ? [] : ["after-refuse" as const]), ...(accept?.interaction === "clicked" ? [] : ["after-accept" as const])];
  const current = result.observation.passes.find((pass) => pass.pass === state);
  const active = tracked.filter((vendor) => vendor.seen[state]);
  const noClick = result.observation.passes.find((pass) => pass.pass === "no-click");
  const unknown = noClick ? unknownHosts(noClick) : [];
  const decided = findings.filter((finding) => calls[finding.id]).length;
  const table = useMemo(() => policyTable(vendors), [vendors]);
  const failedPasses = result.observation.passes.filter((pass) => pass.error);

  const download = () => {
    const name = host.replace(/[^a-z0-9.-]+/gi, "-").replace(/^-+|-+$/g, "") || "site";
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([buildPlan(result, vendors, findings, calls, guess)], { type: "text/markdown" }));
    link.download = `mismatch-fix-plan-${name}.md`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <main className={s.report}>
      <section className={s.verdictless}>
        <p className={s.reportSite}>
          <a href={site} target="_blank" rel="noreferrer">
            {host}
          </a>
          <span>
            {result.cached ? "Saved scan" : "Scanned just now"} from {result.ranFrom}
          </span>
        </p>
        <h1 className={s.big}>
          <motion.span className={top.count > 0 ? s.bigNumberHot : s.bigNumber} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} transition={{ type: "spring", stiffness: 140, damping: 14 }}>
            {top.count}
          </motion.span>
          <span className={s.bigText}>{top.text}</span>
        </h1>
        {guess && (
          <p className={s.guessBack}>
            You guessed <b>{guess}</b>.
          </p>
        )}
        {failedPasses.length > 0 && (
          <p className={s.warn} role="status">
            {failedPasses.length === 3 ? "None of the three visits finished" : `${failedPasses.length} of the 3 visits did not finish`}, so this picture may be incomplete. {failedPasses[0].error}
          </p>
        )}
      </section>

      <section className={s.map} aria-labelledby="map-h">
        <div className={s.mapGraph}>
          <Graph site={host.split(/[/ ]/)[0]} nodes={tracked.map((vendor) => ({ name: vendor.vendor, active: vendor.seen[state] }))} label={`${active.length} of ${tracked.length} tracking tools receive data ${STATE_LABEL[state].toLowerCase()}`} />
          {tracked.length === 0 && <p className={s.mapQuiet}>No tracking tools seen in any of the three visits.</p>}
        </div>
        <div className={s.mapSide}>
          <h2 id="map-h" className={s.h2}>
            Flip the visitor&rsquo;s choice
          </h2>
          <p className={s.mapHint}>A lit line is a company that received requests from the page in that visit.</p>
          <Switch id="report" value={state} onChange={setState} disabled={disabled} />
          {disabled.length > 0 && <p className={s.sideNote}>{disabled.includes("after-refuse") ? "I found no refuse button to click." : "I found no accept button to click."}</p>}
          <p className={s.mapCount} role="status">
            <b>{active.length}</b> of {tracked.length} tracking tools running
          </p>
          <ul className={s.mapList}>
            {tracked.map((vendor) => (
              <li key={vendor.vendor} className={vendor.seen[state] ? s.mapOn : s.mapOff}>
                <span>{vendor.vendor}</span>
                <span>{vendor.named === false ? "not in your policy" : CATEGORY_LABEL[vendor.category]}</span>
              </li>
            ))}
          </ul>
          {current?.shot && (
            <figure className={s.shot}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={current.shot} alt={`Your page as the scanner saw it: ${STATE_LABEL[state].toLowerCase()}`} />
              <figcaption>Your page, {STATE_LABEL[state].toLowerCase()}</figcaption>
            </figure>
          )}
        </div>
      </section>

      <section className={s.findings} aria-labelledby="find-h">
        <h2 id="find-h" className={s.h2}>
          {findings.length === 0 ? "Nothing contradicts your policy" : findings.length === 1 ? "One thing to look at" : `${findings.length} things to look at`}
        </h2>
        {findings.length === 0 ? (
          <p className={s.clean}>
            No tool that needs consent ran before a click or after refusing, and every tool I recognised is named in your policy. This covers one visit to one page, not your whole site.
          </p>
        ) : (
          findings.map((finding, index) => (
            <FindingCard key={finding.id} finding={finding} result={result} index={index} call={calls[finding.id]} onCall={(call) => setCalls((all) => ({ ...all, [finding.id]: call }))} />
          ))
        )}
      </section>

      {vendors.length > 0 && (
        <section className={s.tools} aria-labelledby="tools-h">
          <div className={s.toolsHead}>
            <div>
              <h2 id="tools-h" className={s.h2}>
                Every tool on your page
              </h2>
              <p className={s.mapHint}>Copy this into the cookies section of your policy and correct what I got wrong.</p>
            </div>
            <CopyButton text={table} label="Copy as a table" />
          </div>
          <div className={s.toolGrid}>
            {vendors.map((vendor: VendorState) => (
              <article key={vendor.vendor} className={vendor.needsConsent && (vendor.seen["no-click"] || vendor.seen["after-refuse"]) ? s.toolHot : s.tool}>
                <h3>{vendor.vendor}</h3>
                <p>{CATEGORY_LABEL[vendor.category]}</p>
                <p className={s.toolWhen}>{vendor.seen["no-click"] ? "Loads as soon as the page opens" : vendor.seen["after-refuse"] ? "Loads even after refusing" : "Loads only after accepting"}</p>
                {vendor.cookies.length > 0 && <p className={s.mono}>{vendor.cookies.slice(0, 4).join("  ")}</p>}
              </article>
            ))}
          </div>
          {unknown.length > 0 && (
            <p className={s.unknown}>
              I&rsquo;m not sure what these are, so I have not counted them: <span className={s.mono}>{unknown.slice(0, 8).join(", ")}</span>
              {unknown.length > 8 ? ` and ${unknown.length - 8} more` : ""}. You will know whether you added them.
            </p>
          )}
          {others.length > 0 && <p className={s.unknown}>Tools that do not usually need consent (fonts, payments, support chat) are listed but not counted above.</p>}
        </section>
      )}

      <details className={s.how}>
        <summary>How this scan was produced</summary>
        <ul>
          {result.observation.passes.map((pass) => (
            <li key={pass.pass}>
              {PASS_LABEL[pass.pass]}: {pass.interaction === "clicked" ? `clicked "${pass.clickedLabel}", ` : pass.interaction === "not-found" ? "no button found, " : ""}
              {pass.requests.length} requests to other companies, {pass.cookies.length} cookies.{pass.error ? ` ${pass.error}` : ""}
            </li>
          ))}
          {result.usage.length === 0 ? (
            <li>No language model was called. Policy statements were found with fixed word patterns, which can miss unusual wording.</li>
          ) : (
            result.usage.map((call, index) => (
              <li key={index}>
                Model call {index + 1}: {call.provider}, {call.model}, {call.ok ? `${call.inputTokens} tokens in, ${call.outputTokens} out` : `failed (${call.error})`}. Free tier only, limit 4 calls and 12,000 tokens.
              </li>
            ))
          )}
          {result.policy.droppedClaims > 0 && <li>{result.policy.droppedClaims} statements were thrown away because their words were not in your policy.</li>}
          <li>Tools are named from a fixed list and compared with fixed rules. Sites can behave differently in other countries.</li>
        </ul>
      </details>

      <div className={s.dock}>
        <p role="status">{findings.length === 0 ? "Nothing to decide." : `${decided} of ${findings.length} decided`}</p>
        <div className={s.dockActions}>
          <button type="button" className={s.ghost} onClick={onRestart}>
            <ArrowCounterClockwise aria-hidden="true" /> New scan
          </button>
          <button type="button" className={s.cta} onClick={download}>
            <DownloadSimple weight="bold" aria-hidden="true" /> Download fix plan
          </button>
        </div>
      </div>
    </main>
  );
}
