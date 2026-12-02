"use client";

import { useRef, useState } from "react";
import type { Commitment, ScanResult } from "@/lib/types";
import { CommitForm } from "./CommitForm";
import { EvidenceScreen } from "./EvidenceScreen";
import { StartScreen } from "./StartScreen";
import s from "./mismatch.module.css";

type Phase = "start" | "commit" | "evidence";
type Scan = { state: "idle" } | { state: "running" } | { state: "done"; result: ScanResult } | { state: "error"; message: string };

const STEPS: { phase: Phase; label: string }[] = [
  { phase: "start", label: "Your site" },
  { phase: "commit", label: "Your prediction" },
  { phase: "evidence", label: "Evidence and decisions" },
];

/**
 * The whole product is one journey: give an address, commit a prediction while the scan runs,
 * then read the evidence and decide. Nothing is stored; a reload starts again.
 */
export function Mismatch() {
  const [phase, setPhase] = useState<Phase>("start");
  const [scan, setScan] = useState<Scan>({ state: "idle" });
  const [commitment, setCommitment] = useState<Commitment | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const runId = useRef(0);

  const restart = () => {
    runId.current++;
    setPhase("start");
    setScan({ state: "idle" });
    setCommitment(null);
    setStartError(null);
    window.scrollTo({ top: 0 });
  };

  const begin = async (body: { url: string; attested: true } | { sample: "leaky" | "careful" }) => {
    const id = ++runId.current;
    setStartError(null);
    setCommitment(null);
    setScan({ state: "running" });
    setPhase("commit");
    window.scrollTo({ top: 0 });
    try {
      const response = await fetch("/api/scan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = await response.json().catch(() => null);
      if (id !== runId.current) return;
      if (!response.ok || !data || data.error) {
        const message = data?.message ?? "The scan could not be completed. Check the address and try again.";
        // An address problem is fixed on the start screen; anything else is shown where the user is.
        if (data?.error === "url-not-allowed" || data?.error === "bad-request" || data?.error === "attestation-required") {
          setPhase("start");
          setScan({ state: "idle" });
          setStartError(message);
        } else {
          setScan({ state: "error", message });
        }
        return;
      }
      setScan({ state: "done", result: data as ScanResult });
    } catch {
      if (id === runId.current) setScan({ state: "error", message: "The scan did not finish. Check your connection and try again." });
    }
  };

  return (
    <div className={s.page}>
      <header className={s.masthead}>
        <button type="button" className={s.wordmark} onClick={restart} aria-label="Mismatch, start again">
          <span className={s.wordmarkSign} aria-hidden="true">
            ≠
          </span>
          Mismatch
        </button>
        <ol className={s.steps} aria-label="Progress">
          {STEPS.map((step) => (
            <li key={step.phase} className={step.phase === phase ? s.stepCurrent : undefined} aria-current={step.phase === phase ? "step" : undefined}>
              {step.label}
            </li>
          ))}
        </ol>
      </header>

      {phase === "start" && <StartScreen error={startError} onScan={(url) => begin({ url, attested: true })} onSample={(sample) => begin({ sample })} />}

      {phase === "commit" && scan.state !== "idle" && (
        <CommitForm
          scanState={scan.state}
          scanMessage={scan.state === "error" ? scan.message : null}
          onRestart={restart}
          onCommit={(answers) => {
            setCommitment(answers);
            setPhase("evidence");
            window.scrollTo({ top: 0 });
          }}
        />
      )}

      {phase === "evidence" && scan.state === "done" && commitment && <EvidenceScreen result={scan.result} commitment={commitment} onRestart={restart} />}
    </div>
  );
}
