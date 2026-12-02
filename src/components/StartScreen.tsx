"use client";

import { useState } from "react";
import s from "./mismatch.module.css";

interface Props {
  onScan: (url: string) => void;
  onSample: (sample: "leaky" | "careful") => void;
  error: string | null;
}

export function StartScreen({ onScan, onSample, error }: Props) {
  const [url, setUrl] = useState("");
  const [attested, setAttested] = useState(false);
  const ready = url.trim().length > 3 && attested;

  return (
    <main className={s.start}>
      <h1 className={s.h1}>Your privacy policy says one thing. Check what your site does.</h1>
      <p className={s.lede}>
        Mismatch visits your landing page three times in a clean browser: without clicking, after refusing cookies and after
        accepting them. It then sets what it recorded beside your policy&rsquo;s own words. You decide what to do about each
        difference.
      </p>

      <form
        className={s.urlForm}
        onSubmit={(event) => {
          event.preventDefault();
          if (ready) onScan(url.trim());
        }}
      >
        <div className={s.urlRow}>
          <input
            className={s.field}
            type="text"
            inputMode="url"
            autoComplete="url"
            spellCheck={false}
            placeholder="your-site.com"
            aria-label="Address of your site"
            value={url}
            onChange={(event) => setUrl(event.target.value)}
          />
          <button className={s.button} type="submit" disabled={!ready}>
            Scan my site
          </button>
        </div>
        <label className={s.check}>
          <input type="checkbox" checked={attested} onChange={(event) => setAttested(event.target.checked)} />
          <span>This is my site, or its owner agreed to this scan.</span>
        </label>
        {error && (
          <p className={s.notice} role="alert">
            {error}
          </p>
        )}
        <p className={s.muted}>
          No site yet? Try a sample{" "}
          <button type="button" className={s.linkButton} onClick={() => onSample("leaky")}>
            site with problems
          </button>{" "}
          or a{" "}
          <button type="button" className={s.linkButton} onClick={() => onSample("careful")}>
            site without
          </button>
          .
        </p>
      </form>

      <figure className={s.example}>
        <figcaption className={s.exampleCaption}>What you get for each difference. This one is from the sample site with problems.</figcaption>
        <div className={s.lanes}>
          <div className={s.lane}>
            <span className={s.laneLabel}>You said</span>
            <p className={s.said}>Nothing loads before a visitor clicks.</p>
          </div>
          <div className={`${s.lane} ${s.lanePolicy}`}>
            <span className={s.laneLabel}>Your policy says</span>
            <blockquote className={s.quote}>
              <mark>We do not use any tracking technologies until you give your consent.</mark>
            </blockquote>
          </div>
          <div className={`${s.lane} ${s.laneSite}`}>
            <span className={s.laneLabel}>Your site did</span>
            <div className={s.vendor}>
              <span className={s.vendorName}>Meta Pixel</span> <span className={s.vendorKind}>advertising</span>
              <ul className={s.requests}>
                <li>
                  <span className={s.mono}>connect.facebook.net/en_US/fbevents.js</span>
                  <span className={s.time}>+0.3 s</span>
                </li>
              </ul>
            </div>
            <div className={s.vendor}>
              <span className={s.vendorName}>Hotjar</span> <span className={s.vendorKind}>session recording</span>
              <ul className={s.requests}>
                <li>
                  <span className={s.mono}>static.hotjar.com/c/hotjar-0000000.js</span>
                  <span className={s.time}>+0.3 s</span>
                </li>
              </ul>
            </div>
          </div>
        </div>
      </figure>

      <p className={`${s.small} ${s.muted} ${s.prose}`}>
        Mismatch reports what it observed in one visit to one page. It does not tell you whether your site meets the law, and it is
        not legal advice.
      </p>
    </main>
  );
}
