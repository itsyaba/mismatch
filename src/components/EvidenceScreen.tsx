"use client";

import { useMemo, useState } from "react";
import { DECISION_LABEL, MIN_REASON_CHARS, PASS_LABEL, RULE_TITLE } from "@/lib/labels";
import { unknownHosts } from "@/lib/match/match";
import { compareCommitment, RULE_QUESTION } from "@/lib/recap";
import { buildRecord } from "@/lib/record";
import type { Commitment, Decision, DecisionChoice, EvidenceRow, ScanResult } from "@/lib/types";
import { PolicyLane } from "./PolicyLane";
import { SiteLane } from "./SiteLane";
import s from "./mismatch.module.css";

const CHOICES: DecisionChoice[] = ["remove", "gate-behind-consent", "change-policy", "take-to-professional"];
type Draft = { choice?: DecisionChoice; reason: string };

interface Props {
  result: ScanResult;
  commitment: Commitment;
  onRestart: () => void;
}

function Row(props: { row: EvidenceRow; result: ScanResult; youSaid: string; question: string; reveal?: boolean; children?: React.ReactNode }) {
  const { row, result } = props;
  return (
    <section className={s.row} aria-labelledby={`row-${row.id}`}>
      <div className={s.rowHead}>
        <h3 className={s.h3} id={`row-${row.id}`}>
          {RULE_TITLE[row.rule]}
        </h3>
        <p className={s.note}>{row.note}</p>
      </div>
      <div className={`${s.lanes} ${props.reveal ? s.reveal : ""}`}>
        <div className={s.lane}>
          <span className={s.laneLabel}>You said</span>
          <p className={`${s.small} ${s.muted}`} style={{ marginBottom: "0.4rem" }}>
            {props.question}
          </p>
          <p className={s.said}>{props.youSaid}</p>
        </div>
        <div className={`${s.lane} ${s.lanePolicy}`}>
          <span className={s.laneLabel}>Your policy says</span>
          <PolicyLane row={row} policy={result.policy} />
        </div>
        <div className={`${s.lane} ${s.laneSite}`}>
          <span className={s.laneLabel}>Your site did</span>
          <SiteLane row={row} />
        </div>
      </div>
      {props.children}
    </section>
  );
}

function DecisionPanel({ rowId, draft, onChange }: { rowId: string; draft: Draft; onChange: (draft: Draft) => void }) {
  const recorded = Boolean(draft.choice) && draft.reason.trim().length >= MIN_REASON_CHARS;
  return (
    <fieldset className={s.decide}>
      <legend>What will you do about this?</legend>
      <div className={s.options}>
        {CHOICES.map((choice) => (
          <label className={s.option} key={choice}>
            <input type="radio" name={`decision-${rowId}`} checked={draft.choice === choice} onChange={() => onChange({ ...draft, choice })} />
            <span>{DECISION_LABEL[choice]}</span>
          </label>
        ))}
      </div>
      <label className={s.reason}>
        <span className={s.small}>Your reason, in a line</span>
        <textarea value={draft.reason} onChange={(event) => onChange({ ...draft, reason: event.target.value })} />
      </label>
      <p className={`${s.small} ${recorded ? s.decided : s.muted}`} role="status">
        {recorded
          ? "Recorded. This goes into your decision record."
          : "Choose one and write your reason. If you leave this, the record will list it as not reviewed."}
      </p>
    </fieldset>
  );
}

function RunDetails({ result }: { result: ScanResult }) {
  const tokens = result.usage.reduce((sum, call) => sum + call.inputTokens + call.outputTokens, 0);
  return (
    <details className={s.details}>
      <summary>How this run was produced</summary>
      <ul className={s.detailsBody}>
        <li>
          {result.cached ? "Loaded from a saved run" : "Scanned just now"} from {result.ranFrom}, {result.observation.scannedAt.slice(0, 16).replace("T", " ")} UTC. Some
          sites show a consent banner only to visitors in certain countries.
        </li>
        {result.observation.passes.map((pass) => (
          <li key={pass.pass}>
            {PASS_LABEL[pass.pass]}:{" "}
            {pass.interaction === "clicked" ? `clicked "${pass.clickedLabel}", ` : pass.interaction === "not-found" ? "no button found, " : ""}
            {pass.requests.length} requests to other companies, {pass.cookies.length} cookies.{pass.error ? ` ${pass.error}` : ""}
          </li>
        ))}
        {result.usage.length === 0 ? (
          <li>No language model was called in this run.</li>
        ) : (
          result.usage.map((call, index) => (
            <li key={index}>
              Model call {index + 1}: {call.provider}, {call.model}, {call.ok ? `${call.inputTokens} tokens in and ${call.outputTokens} out` : `failed (${call.error})`}.
            </li>
          ))
        )}
        {result.usage.length > 0 && (
          <li>
            Total: {result.usage.length} of 4 allowed calls, {tokens} of 12,000 allowed tokens. Free-tier models only.
          </li>
        )}
        {result.policy.droppedClaims > 0 && (
          <li>
            {result.policy.droppedClaims} statement{result.policy.droppedClaims === 1 ? " was" : "s were"} discarded because the words did not appear in your policy.
          </li>
        )}
        <li>Tools are recognised from a fixed list of common services; the comparison uses fixed rules, not a model.</li>
      </ul>
    </details>
  );
}

export function EvidenceScreen({ result, commitment, onRestart }: Props) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const recap = useMemo(() => compareCommitment(commitment, result), [commitment, result]);
  const differing = recap.filter((line) => line.differs).length;
  const said = (row: EvidenceRow) => recap.find((line) => line.key === RULE_QUESTION[row.rule])!;

  const top = result.rows.filter((row) => row.highStakes);
  const other = result.rows.filter((row) => !row.highStakes);
  const noClick = result.observation.passes.find((pass) => pass.pass === "no-click");
  const unknown = noClick ? unknownHosts(noClick) : [];

  const decisions: Decision[] = Object.entries(drafts)
    .filter(([, draft]) => draft.choice && draft.reason.trim().length >= MIN_REASON_CHARS)
    .map(([rowId, draft]) => ({ rowId, choice: draft.choice!, reason: draft.reason }));
  const undecided = top.length - decisions.length;

  const site = result.observation.finalUrl || result.observation.url;
  const download = () => {
    const host = site.replace(/^https?:\/\//, "").replace(/[^a-z0-9.-]+/gi, "-").replace(/^-+|-+$/g, "") || "site";
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([buildRecord(result, commitment, decisions)], { type: "text/markdown" }));
    link.download = `mismatch-record-${host}.md`;
    link.click();
    URL.revokeObjectURL(link.href);
  };

  return (
    <main className={s.evidence}>
      <header className={s.summary}>
        <p className={`${s.muted} ${s.site}`}>
          <a href={site} target="_blank" rel="noreferrer">
            {site.replace(/^https?:\/\//, "")}
          </a>
        </p>
        <h1 className={s.h2}>
          {differing === 0
            ? "Your predictions matched what the site did."
            : `Your prediction differed from what the site did in ${differing} of ${recap.length} places.`}
        </h1>
        <table className={s.recap}>
          <caption>Your answers beside what the browser recorded.</caption>
          <thead>
            <tr>
              <th scope="col">Question</th>
              <th scope="col">You said</th>
              <th scope="col">Your site did</th>
            </tr>
          </thead>
          <tbody>
            {recap.map((line) => (
              <tr key={line.key} className={line.differs ? s.recapDiffers : undefined}>
                <th scope="row">{line.question}</th>
                <td data-label="You said">{line.youSaid}</td>
                <td data-label="Your site did">
                  {line.siteDid}
                  {line.differs && <span className={s.differs}>differs</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {result.observation.passes.some((pass) => pass.error) && (
          <p className={s.notice}>
            {result.observation.passes.every((pass) => pass.error) ? "None of the three visits finished" : "At least one visit did not finish"}, so
            what is shown here may be incomplete. The details are under &ldquo;How this run was produced&rdquo;.
          </p>
        )}
      </header>

      {top.length > 0 && (
        <div style={{ display: "grid", gap: "clamp(2.5rem, 6vw, 4rem)" }}>
          {top.map((row, index) => (
            <Row key={row.id} row={row} result={result} youSaid={said(row).youSaid} question={said(row).question} reveal={index === 0}>
              <DecisionPanel
                rowId={row.id}
                draft={drafts[row.id] ?? { reason: "" }}
                onChange={(draft) => setDrafts((current) => ({ ...current, [row.id]: draft }))}
              />
            </Row>
          ))}
        </div>
      )}

      {result.rows.length === 0 && (
        <div className={s.prose} style={{ display: "grid", gap: "0.75rem" }}>
          <h2 className={s.h3}>Nothing to set against your policy in this visit</h2>
          <p>
            Nothing that needs consent loaded before a click or after refusing, and every tool I recognised is named in your policy.
            This is one visit to one page, so it does not show what happens on other pages or for visitors elsewhere.
          </p>
        </div>
      )}

      {(other.length > 0 || unknown.length > 0) && (
        <details className={s.other} open={top.length === 0}>
          <summary>Other things I noticed ({other.length + (unknown.length ? 1 : 0)})</summary>
          <div className={s.otherBody}>
            {other.map((row) => (
              <Row key={row.id} row={row} result={result} youSaid={said(row).youSaid} question={said(row).question} />
            ))}
            {unknown.length > 0 && (
              <section className={s.prose}>
                <h3 className={s.h3}>Requests I could not identify</h3>
                <p className={s.note} style={{ marginTop: "0.35rem" }}>
                  I&rsquo;m not sure what these are for. They went to other companies before any click, but they are not on my list of
                  known tools, so I have not counted them above. You will know whether you added them.
                </p>
                <ul className={`${s.hosts} ${s.mono}`}>
                  {unknown.map((host) => (
                    <li key={host}>{host}</li>
                  ))}
                </ul>
              </section>
            )}
          </div>
        </details>
      )}

      {result.policy.mode === "rules-only" && result.policy.text && (
        <details className={s.details}>
          <summary>Your policy&rsquo;s text, as I read it</summary>
          <p className={s.policyText} style={{ marginTop: "1rem" }}>
            {result.policy.text}
          </p>
        </details>
      )}

      <RunDetails result={result} />

      <div className={s.finish}>
        <p className={s.small} role="status">
          {top.length === 0
            ? "No decisions are needed for this visit."
            : undecided === 0
              ? `All ${top.length} decided.`
              : `${decisions.length} of ${top.length} decided. ${undecided} will be listed as not reviewed.`}
        </p>
        <div className={s.actions}>
          <button type="button" className={s.buttonQuiet} onClick={onRestart}>
            Scan another site
          </button>
          <button type="button" className={s.button} onClick={download}>
            Download decision record
          </button>
        </div>
      </div>
    </main>
  );
}
