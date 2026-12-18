"use client";

import { PlusIcon } from "@phosphor-icons/react/ssr";
import { useState } from "react";
import type { DayAction, DayActionResult, ServingView } from "@/lib/view/home";

// Any-time items (Anmum Materna, an as-needed medicine, a vitamin): a count, a gentle note after the
// reminder time, one tap to log one. Drinks are "had by the glass"; medicines are "taken".
export function ServingsStrip({ servings, canLog, run }: { servings: ServingView[]; canLog: boolean; run: (a: DayAction) => Promise<DayActionResult> }) {
  const [error, setError] = useState<string | null>(null);
  if (servings.length === 0) return null;
  return (
    <section aria-label="Any time today" className="cloth overflow-hidden rounded-[16px]">
      {servings.map((s) => {
        const range = s.min === s.max ? `${s.max}` : `${s.min}-${s.max}`;
        const note = s.skipped
          ? "Skipped today"
          : s.needsReminder
            ? s.nudge
            : s.taken >= s.max
              ? "All done for today"
              : `By ${s.deadlineLabel}`;
        return (
          <div key={s.ruleId} className="flex items-center gap-3 border-t border-rule px-4 py-3.5 first:border-t-0">
            <div className="min-w-0 flex-1">
              <p className="text-base font-medium leading-snug">{s.name}</p>
              <p className={`tnum mt-0.5 text-[0.875rem] leading-snug ${s.needsReminder ? "text-ribbon" : "text-ink-soft"}`}>
                {s.taken} of {range} today
                <span className="block">{note}</span>
              </p>
            </div>
            {canLog && s.canTakeMore ? (
              <button
                type="button"
                onClick={async () => {
                  setError(null);
                  const r = await run({ type: "serving", ruleId: s.ruleId });
                  if (!r.ok) setError(r.error);
                }}
                className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-[12px] bg-accent-soft px-3.5 text-[0.9375rem] font-semibold whitespace-nowrap text-ribbon transition-transform duration-150 active:scale-[0.97] disabled:opacity-60"
              >
                <PlusIcon aria-hidden className="size-4" weight="bold" /> {s.button}
              </button>
            ) : null}
          </div>
        );
      })}
      {error ? <p role="alert" className="border-t border-rule px-4 py-3 text-[0.9375rem] text-ribbon">{error}</p> : null}
    </section>
  );
}
