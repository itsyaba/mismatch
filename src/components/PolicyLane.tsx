"use client";

import { useState } from "react";
import { CLAIM_LABEL } from "@/lib/labels";
import type { Claim, EvidenceRow, PolicyDoc } from "@/lib/types";
import s from "./mismatch.module.css";

const CONTEXT_CHARS = 260;

/**
 * One statement from the policy. The words are cut from the fetched policy text by position,
 * so what is shown is always the policy's own wording, never text written by a model.
 */
function Quote({ policy, claim }: { policy: PolicyDoc; claim: Claim }) {
  const [open, setOpen] = useState(false);
  const words = policy.text.slice(claim.start, claim.end);
  const from = Math.max(0, claim.start - CONTEXT_CHARS);
  const to = Math.min(policy.text.length, claim.end + CONTEXT_CHARS);

  return (
    <figure className={s.quote}>
      <figcaption className={s.quoteKind}>{CLAIM_LABEL[claim.type]}</figcaption>
      <blockquote>
        <mark>{words}</mark>
      </blockquote>
      <button type="button" className={`${s.linkButton} ${s.small}`} aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? "Hide surrounding text" : "Show surrounding text"}
      </button>
      {open && (
        <p className={s.context}>
          {from > 0 && "… "}
          {policy.text.slice(from, claim.start)}
          <mark>{words}</mark>
          {policy.text.slice(claim.end, to)}
          {to < policy.text.length && " …"}
        </p>
      )}
    </figure>
  );
}

function Group({ title, policy, claims }: { title: string; policy: PolicyDoc; claims: Claim[] }) {
  if (claims.length === 0) return null;
  return (
    <div>
      <p className={s.small} style={{ fontWeight: 600, marginBottom: "0.5rem" }}>
        {title}
      </p>
      {claims.map((claim) => (
        <Quote key={`${claim.type}-${claim.start}`} policy={policy} claim={claim} />
      ))}
    </div>
  );
}

/** The policy's side of a row: statements the observation cuts against, and statements that could cover it. */
export function PolicyLane({ row, policy }: { row: EvidenceRow; policy: PolicyDoc }) {
  if (policy.mode === "not-found") {
    return <p>I found no privacy policy linked from this page, so there is nothing to set this against.</p>;
  }

  const rulesOnly = policy.mode === "rules-only" && (
    <p className={`${s.small} ${s.muted}`} style={{ marginTop: "0.75rem" }}>
      No language model was available, so I searched your policy for set phrases. I may have missed statements worded differently.{" "}
      <a href={policy.url ?? "#"} target="_blank" rel="noreferrer">
        Open your policy
      </a>
    </p>
  );

  if (row.against.length === 0 && row.covering.length === 0) {
    return (
      <div>
        <p>{policy.mode === "rules-only" ? "I found nothing in your policy about this." : "Your policy says nothing I could match to this."}</p>
        {rulesOnly}
        {row.rule === "vendor-not-in-policy" && (
          <p className={`${s.small} ${s.muted}`} style={{ marginTop: "0.5rem" }}>
            Tools it does name: {policy.vendorsMentioned.length ? policy.vendorsMentioned.join(", ") : "none that I recognise"}.
          </p>
        )}
      </div>
    );
  }

  return (
    <div>
      <Group title="Cuts against" policy={policy} claims={row.against} />
      <Group title="Could cover" policy={policy} claims={row.covering} />
      {rulesOnly}
    </div>
  );
}
