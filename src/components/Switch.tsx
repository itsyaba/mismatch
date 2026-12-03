"use client";

import { motion } from "motion/react";
import type { PassName } from "@/lib/types";
import s from "./app.module.css";

export const STATE_LABEL: Record<PassName, string> = {
  "no-click": "Before any click",
  "after-refuse": "After refusing",
  "after-accept": "After accepting",
};

const ORDER: PassName[] = ["no-click", "after-refuse", "after-accept"];

/** Three positions of the same visitor's choice. Moving it changes which lines in the graph are lit. */
export function Switch({ value, onChange, disabled = [], id }: { value: PassName; onChange?: (value: PassName) => void; disabled?: PassName[]; id: string }) {
  return (
    <div className={s.switch} role="radiogroup" aria-label="Visitor's choice">
      {ORDER.map((name) => (
        <button
          key={name}
          type="button"
          role="radio"
          aria-checked={value === name}
          disabled={disabled.includes(name) || !onChange}
          className={value === name ? s.switchOn : undefined}
          onClick={() => onChange?.(name)}
        >
          {value === name && <motion.span layoutId={`thumb-${id}`} className={s.switchThumb} transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
          <span>{STATE_LABEL[name]}</span>
        </button>
      ))}
    </div>
  );
}
