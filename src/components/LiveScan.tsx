"use client";

import { CursorClick, FileText, Warning } from "@phosphor-icons/react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState } from "react";
import { CATEGORY_LABEL } from "@/lib/labels";
import type { Category, PassName } from "@/lib/types";
import { STATE_LABEL } from "./Switch";
import s from "./app.module.css";

export interface PassLive {
  status: "waiting" | "loading" | "done";
  shot?: string;
  hits: { vendor: string; category: Category; atMs: number }[];
  clicked?: string;
  noButton?: boolean;
  error?: string;
}

export interface Live {
  passes: Record<PassName, PassLive>;
  policy: "looking" | "found" | "read" | "not-found";
  statements: number;
}

export const emptyLive = (): Live => ({
  passes: {
    "no-click": { status: "waiting", hits: [] },
    "after-refuse": { status: "waiting", hits: [] },
    "after-accept": { status: "waiting", hits: [] },
  },
  policy: "looking",
  statements: 0,
});

export const GUESSES = ["0", "1 or 2", "3 to 5", "6 or more"];
const ORDER: PassName[] = ["no-click", "after-refuse", "after-accept"];

const ACTION: Record<PassName, string> = {
  "no-click": "Touching nothing",
  "after-refuse": "Looking for a refuse button",
  "after-accept": "Looking for an accept button",
};

function Window({ name, pass }: { name: PassName; pass: PassLive }) {
  const action = pass.clicked ? `Clicked "${pass.clicked}"` : pass.noButton ? "No button found" : ACTION[name];
  return (
    <article className={s.window} data-status={pass.status}>
      <header className={s.windowBar}>
        <span className={s.windowDots} aria-hidden="true" />
        <span className={s.windowTitle}>{STATE_LABEL[name]}</span>
        <span className={s.windowStatus}>{pass.status === "done" ? "Done" : pass.status === "loading" ? "Watching" : "Starting"}</span>
      </header>
      <div className={s.windowView}>
        {pass.shot ? (
          <motion.img key={pass.shot.length} src={pass.shot} alt={`The page as it looked: ${STATE_LABEL[name].toLowerCase()}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }} />
        ) : (
          <div className={s.windowWait} aria-hidden="true" />
        )}
        {pass.status !== "done" && <span className={s.scanLine} aria-hidden="true" />}
      </div>
      <p className={s.windowAction}>
        {pass.error ? <Warning aria-hidden="true" /> : <CursorClick aria-hidden="true" />}
        {pass.error ? "This visit did not finish" : action}
      </p>
      <ul className={s.hits} aria-label={`Tools seen ${STATE_LABEL[name].toLowerCase()}`}>
        <AnimatePresence initial={false}>
          {pass.hits.map((hit) => (
            <motion.li key={hit.vendor} className={s.hit} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ type: "spring", stiffness: 300, damping: 26 }}>
              <span className={s.hitName}>{hit.vendor}</span>
              <span className={s.hitKind}>{CATEGORY_LABEL[hit.category]}</span>
              <span className={s.hitTime}>{(hit.atMs / 1000).toFixed(1)} s</span>
            </motion.li>
          ))}
        </AnimatePresence>
        {pass.status === "done" && pass.hits.length === 0 && <li className={s.hitNone}>Nothing I recognise loaded.</li>}
      </ul>
    </article>
  );
}

export function LiveScan({ site, live, guess, onGuess, failed, onBack }: { site: string; live: Live; guess: string | null; onGuess: (guess: string) => void; failed: string | null; onBack: () => void }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  const policy =
    live.policy === "looking"
      ? "Looking for your privacy policy"
      : live.policy === "found"
        ? "Reading your privacy policy"
        : live.policy === "read"
          ? `Policy read, ${live.statements} statement${live.statements === 1 ? "" : "s"} about tracking`
          : "No privacy policy found";

  return (
    <main className={s.live}>
      <header className={s.liveHead}>
        <div>
          <h1 className={s.h2}>
            {failed ? "The scan did not finish" : "Visiting"} <span className={s.liveSite}>{site}</span>
          </h1>
          {failed ? (
            <p className={s.formError} role="alert">
              {failed}{" "}
              <button type="button" className={s.inlineLink} onClick={onBack}>
                Try another address
              </button>
            </p>
          ) : (
            <p className={s.livePolicy} role="status">
              <FileText aria-hidden="true" /> {policy} <span className={s.liveClock}>{seconds} s</span>
            </p>
          )}
        </div>
        {!failed && (
          <div className={s.guess}>
            <p id="guess-q">Your guess: how many companies get data before a visitor clicks?</p>
            <div className={s.guessRow} role="radiogroup" aria-labelledby="guess-q">
              {GUESSES.map((option) => (
                <button key={option} type="button" role="radio" aria-checked={guess === option} className={guess === option ? s.chipOn : s.chip} onClick={() => onGuess(option)}>
                  {option}
                </button>
              ))}
            </div>
          </div>
        )}
      </header>
      <div className={s.windows}>
        {ORDER.map((name) => (
          <Window key={name} name={name} pass={live.passes[name]} />
        ))}
      </div>
    </main>
  );
}
