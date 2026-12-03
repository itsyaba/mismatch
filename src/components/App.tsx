"use client";

import { useRef, useState } from "react";
import type { ScanEvent, ScanResult } from "@/lib/types";
import { Home } from "./Home";
import { emptyLive, LiveScan, type Live } from "./LiveScan";
import { Report } from "./Report";
import s from "./app.module.css";

type Stage = "home" | "scan" | "report";
type Line = ScanEvent | { type: "result"; result: ScanResult } | { type: "error"; error: string; message: string };

function applyEvent(live: Live, event: ScanEvent): Live {
  if (event.type === "policy") return { ...live, policy: event.status, statements: event.statements ?? live.statements };
  const pass = live.passes[event.pass];
  const next =
    event.type === "pass-start"
      ? { ...pass, status: "loading" as const }
      : event.type === "hit"
        ? { ...pass, hits: [...pass.hits, { vendor: event.vendor, category: event.category, atMs: event.atMs }] }
        : event.type === "shot"
          ? { ...pass, shot: event.image }
          : event.type === "click"
            ? { ...pass, clicked: event.label }
            : event.type === "no-button"
              ? { ...pass, noButton: true }
              : { ...pass, status: "done" as const, error: event.error };
  return { ...live, passes: { ...live.passes, [event.pass]: next } };
}

/** One journey: give an address, watch the three visits, read the report. Nothing is stored. */
export function App() {
  const [stage, setStage] = useState<Stage>("home");
  const [site, setSite] = useState("");
  const [live, setLive] = useState<Live>(emptyLive);
  const [result, setResult] = useState<ScanResult | null>(null);
  const [guess, setGuess] = useState<string | null>(null);
  const [homeError, setHomeError] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const run = useRef(0);

  const restart = () => {
    run.current++;
    setStage("home");
    setResult(null);
    setFailed(null);
    setGuess(null);
    window.scrollTo({ top: 0 });
  };

  const begin = async (body: { url: string } | { sample: string }, label: string) => {
    const id = ++run.current;
    const startedAt = Date.now();
    setHomeError(null);
    setFailed(null);
    setResult(null);
    setGuess(null);
    setLive(emptyLive());
    setSite(label);
    setStage("scan");
    window.scrollTo({ top: 0 });

    const handle = (line: Line) => {
      if (id !== run.current) return;
      if (line.type === "result") {
        // Leave the finished visits on screen for a moment before the report replaces them.
        const wait = Math.max(0, 1400 - (Date.now() - startedAt)) + 700;
        setTimeout(() => {
          if (id !== run.current) return;
          setResult(line.result);
          setStage("report");
          window.scrollTo({ top: 0 });
        }, wait);
      } else if (line.type === "error") {
        setFailed(line.message);
      } else {
        setLive((current) => applyEvent(current, line));
      }
    };

    try {
      const response = await fetch("/api/scan", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      if (!response.ok || !response.body) {
        const problem = (await response.json().catch(() => null)) as { message?: string } | null;
        if (id !== run.current) return;
        setStage("home");
        setHomeError(problem?.message ?? "That address could not be scanned.");
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const text of lines) if (text.trim()) handle(JSON.parse(text) as Line);
        if (done) break;
      }
      if (buffer.trim()) handle(JSON.parse(buffer) as Line);
    } catch {
      if (id === run.current) setFailed("The connection dropped before the scan finished.");
    }
  };

  return (
    <div className={s.page}>
      <header className={s.nav}>
        <button type="button" className={s.brand} onClick={restart} aria-label="Mismatch, back to start">
          <span className={s.brandSign} aria-hidden="true">
            ≠
          </span>
          Mismatch
        </button>
        <p className={s.navNote}>Runs on free models only</p>
      </header>

      {stage === "home" && <Home error={homeError} onScan={(url) => begin({ url }, url.replace(/^https?:\/\//, "").replace(/\/$/, ""))} onSample={() => begin({ sample: "leaky" }, "tablemate.app (sample)")} />}
      {stage === "scan" && <LiveScan site={site} live={live} guess={guess} onGuess={setGuess} failed={failed} onBack={restart} />}
      {stage === "report" && result && <Report result={result} guess={guess} name={site.includes("(sample)") ? site : undefined} onRestart={restart} />}
    </div>
  );
}
