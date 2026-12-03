"use client";

import { ArrowRight, Play } from "@phosphor-icons/react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import type { PassName } from "@/lib/types";
import { Graph } from "./Graph";
import { STATE_LABEL, Switch } from "./Switch";
import s from "./app.module.css";

/** What the sample site does, used for the moving picture beside the headline. */
const SAMPLE: { name: string; seen: PassName[] }[] = [
  { name: "Meta Pixel", seen: ["no-click", "after-refuse", "after-accept"] },
  { name: "Google Analytics", seen: ["no-click", "after-refuse", "after-accept"] },
  { name: "Hotjar", seen: ["no-click", "after-refuse", "after-accept"] },
  { name: "Google Tag Manager", seen: ["no-click", "after-refuse", "after-accept"] },
  { name: "LinkedIn Insight", seen: ["after-accept"] },
];
const CYCLE: PassName[] = ["no-click", "after-refuse", "after-accept"];

export function Home({ onScan, onSample, error }: { onScan: (url: string) => void; onSample: () => void; error: string | null }) {
  const [url, setUrl] = useState("");
  const [state, setState] = useState<PassName>("no-click");

  useEffect(() => {
    const timer = setInterval(() => setState((current) => CYCLE[(CYCLE.indexOf(current) + 1) % CYCLE.length]), 2600);
    return () => clearInterval(timer);
  }, []);

  const nodes = SAMPLE.map((tool) => ({ name: tool.name, active: tool.seen.includes(state) }));
  const live = nodes.filter((node) => node.active).length;

  return (
    <main className={s.home}>
      <section className={s.hero}>
        <motion.div className={s.heroCopy} initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}>
          <h1 className={s.h1}>
            See who your site tells about <em>your visitors.</em>
          </h1>
          <p className={s.lede}>
            Mismatch opens your page in three clean browsers, records every tracker, and checks it against your own privacy policy.
          </p>
          <form
            className={s.scanForm}
            onSubmit={(event) => {
              event.preventDefault();
              if (url.trim().length > 3) onScan(url.trim());
            }}
          >
            <label htmlFor="site" className={s.label}>
              Your landing page
            </label>
            <div className={s.scanRow}>
              <input id="site" className={s.input} inputMode="url" autoComplete="url" spellCheck={false} placeholder="yourstartup.com" value={url} onChange={(event) => setUrl(event.target.value)} aria-describedby={error ? "site-error" : undefined} />
              <button type="submit" className={s.cta} disabled={url.trim().length <= 3}>
                Scan my site <ArrowRight weight="bold" aria-hidden="true" />
              </button>
            </div>
            {error && (
              <p id="site-error" className={s.formError} role="alert">
                {error}
              </p>
            )}
          </form>
          <button type="button" className={s.ghost} onClick={onSample}>
            <Play weight="fill" aria-hidden="true" /> Watch a sample scan
          </button>
        </motion.div>

        <motion.div className={s.heroArt} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.9, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}>
          <Graph site="tablemate.app" nodes={nodes} label={`Sample site: ${live} of ${nodes.length} companies receive data ${STATE_LABEL[state].toLowerCase()}`} />
          <div className={s.heroArtFoot}>
            <Switch id="hero" value={state} />
            <p className={s.heroCount} aria-hidden="true">
              <b>{live}</b> companies receiving data
            </p>
          </div>
        </motion.div>
      </section>

      <section className={s.leave} aria-labelledby="leave">
        <h2 id="leave" className={s.h2}>
          What you leave with
        </h2>
        <div className={s.bento}>
          <article className={`${s.cell} ${s.cellWide}`}>
            <h3 className={s.h3}>The sentence your site contradicts</h3>
            <p className={s.cellText}>Quoted from your own policy, word for word, beside what the browser recorded.</p>
            <blockquote className={s.cellQuote}>
              <mark className={s.mark}>We do not use any tracking technologies until you give your consent.</mark>
            </blockquote>
            <p className={s.cellProof}>
              <span className={s.mono}>connect.facebook.net/en_US/fbevents.js</span>
              <span>0.3 s after the page opened, nothing clicked</span>
            </p>
          </article>
          <article className={s.cell}>
            <h3 className={s.h3}>A fix you can paste</h3>
            <p className={s.cellText}>Written from the scripts found on your page, not from a template.</p>
            <pre className={s.cellCode}>{`<script type="text/plain"\n  data-consent="marketing"\n  data-src="…/fbevents.js">\n</script>`}</pre>
          </article>
          <article className={s.cell}>
            <h3 className={s.h3}>Your decision, on record</h3>
            <p className={s.cellText}>Fix it, keep it on purpose, or take it to someone who knows. You choose for each finding and download the plan.</p>
          </article>
          <article className={`${s.cell} ${s.cellWide} ${s.cellQuiet}`}>
            <h3 className={s.h3}>What it will not do</h3>
            <p className={s.cellText}>
              It will not tell you whether you meet the law. It reports one visit to one page, and says so when it is unsure. Scan only sites you own or are allowed to test.
            </p>
          </article>
        </div>
      </section>
    </main>
  );
}
