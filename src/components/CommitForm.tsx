"use client";

import { useEffect, useState } from "react";
import { BELIEF_LABEL, YES_NO_LABEL } from "@/lib/labels";
import { QUESTIONS } from "@/lib/recap";
import type { Belief, Commitment, YesNoUnsure } from "@/lib/types";
import s from "./mismatch.module.css";

const BELIEFS: Belief[] = ["nothing", "analytics", "ads-or-more", "not-sure"];
const YES_NO: YesNoUnsure[] = ["yes", "no", "not-sure"];

interface Props {
  scanState: "running" | "done" | "error";
  scanMessage: string | null;
  onCommit: (commitment: Commitment) => void;
  onRestart: () => void;
}

function Question<T extends string>(props: { name: string; legend: string; options: T[]; labels: Record<T, string>; value: T | undefined; onChange: (value: T) => void }) {
  return (
    <fieldset className={s.question}>
      <legend>{props.legend}</legend>
      <div className={s.options}>
        {props.options.map((option) => (
          <label className={s.option} key={option}>
            <input type="radio" name={props.name} checked={props.value === option} onChange={() => props.onChange(option)} />
            <span>{props.labels[option]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * The founder commits to their own answers before any evidence is shown.
 * The scan runs meanwhile, so the form costs no extra waiting.
 */
export function CommitForm({ scanState, scanMessage, onCommit, onRestart }: Props) {
  const [answers, setAnswers] = useState<Partial<Commitment>>({});
  const [elapsed, setElapsed] = useState(0);
  const complete = Boolean(answers.beforeClick && answers.afterRefuse && answers.policyNamesAllTools && answers.oneClickRefuse);

  useEffect(() => {
    if (scanState !== "running") return;
    const timer = setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, [scanState]);

  const set = <K extends keyof Commitment>(key: K, value: Commitment[K]) => setAnswers((current) => ({ ...current, [key]: value }));

  return (
    <main className={s.commit}>
      <div className={s.prose} style={{ display: "grid", gap: "0.75rem" }}>
        <h1 className={s.h2}>First, what do you think your site does?</h1>
        <p>
          Answer from memory. Your answers are set beside what the browser records, so you see where your picture of the site and
          the site itself differ.
        </p>
      </div>

      {scanState === "error" ? (
        <div className={s.notice} role="alert">
          <p>{scanMessage}</p>
          <p style={{ marginTop: "0.75rem" }}>
            <button type="button" className={s.buttonQuiet} onClick={onRestart}>
              Try another address
            </button>
          </p>
        </div>
      ) : (
        <>
          <form
            style={{ display: "grid", gap: "1.25rem" }}
            onSubmit={(event) => {
              event.preventDefault();
              if (complete && scanState === "done") onCommit(answers as Commitment);
            }}
          >
            <Question name="beforeClick" legend={QUESTIONS.beforeClick} options={BELIEFS} labels={BELIEF_LABEL} value={answers.beforeClick} onChange={(v) => set("beforeClick", v)} />
            <Question name="afterRefuse" legend={QUESTIONS.afterRefuse} options={BELIEFS} labels={BELIEF_LABEL} value={answers.afterRefuse} onChange={(v) => set("afterRefuse", v)} />
            <Question name="policyNamesAllTools" legend={QUESTIONS.policyNamesAllTools} options={YES_NO} labels={YES_NO_LABEL} value={answers.policyNamesAllTools} onChange={(v) => set("policyNamesAllTools", v)} />
            <Question name="oneClickRefuse" legend={QUESTIONS.oneClickRefuse} options={YES_NO} labels={YES_NO_LABEL} value={answers.oneClickRefuse} onChange={(v) => set("oneClickRefuse", v)} />

            <div className={s.actions} style={{ paddingTop: "0.5rem" }}>
              <button className={s.button} type="submit" disabled={!complete || scanState !== "done"}>
                {complete && scanState === "running" ? "Still visiting your site…" : "Show me what my site did"}
              </button>
              <p className={s.status} role="status">
                <span className={scanState === "running" ? s.pulse : s.pulseDone} aria-hidden="true" />
                {scanState === "running"
                  ? `Visiting your site three times. This usually takes about 30 seconds (${elapsed} s so far).`
                  : "The visits are finished. Nothing is shown until you have answered."}
              </p>
            </div>
          </form>
        </>
      )}
    </main>
  );
}
