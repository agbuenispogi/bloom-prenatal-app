"use client";

import { useState } from "react";
import { addDays, type CareDate } from "@/lib/engine";
import { KIND_LABEL, summarize, type DiaryDay, type GlucoseTargets, type Reading } from "@/lib/glucose";
import { SugarChart } from "./chart";
import { clockLabel, dayLong, MEAL_LABEL } from "./format";
import { kindPhrase, SugarMark, SugarValue } from "./sugar-mark";

const RANGES = [
  { key: "7", label: "7 days", days: 7 },
  { key: "14", label: "14 days", days: 14 },
  { key: "30", label: "30 days", days: 30 },
  { key: "all", label: "All", days: null },
] as const;
type RangeKey = (typeof RANGES)[number]["key"];
type Series = "after" | "fasting";

function Segmented<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { key: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-1 rounded-[12px] bg-paper-sunk p-1">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          role="radio"
          aria-checked={value === o.key}
          onClick={() => onChange(o.key)}
          className={`min-h-10 flex-1 rounded-[9px] px-2 text-[0.875rem] whitespace-nowrap transition-colors duration-150 ${value === o.key ? "bg-card font-semibold text-ink shadow-[0_1px_2px_rgb(24_24_27/0.08)]" : "text-ink-soft"}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

// How the readings are going over a range: per-check averages, the chart, and every reading over target
// with what she ate before it. Facts only; Bloom doesn't judge food or give advice.
export function Trends({ days, readings, targets, tz, today }: { days: DiaryDay[]; readings: Reading[]; targets: GlucoseTargets; tz: string; today: CareDate }) {
  const [range, setRange] = useState<RangeKey>("7");
  const [series, setSeries] = useState<Series>("after");
  const r = RANGES.find((x) => x.key === range)!;
  const first = days.at(-1)?.careDate ?? today;
  const from = r.days ? addDays(today, -(r.days - 1)) : first;
  const meals = days.flatMap((d) => d.meals);
  const s = summarize(readings, meals, targets, { from, to: today });
  const inRange = readings.filter((x) => x.careDate >= from && x.careDate <= today);
  const after = inRange.filter((x) => x.kind.startsWith("after_"));
  const fasting = inRange.filter((x) => x.kind === "fasting");
  // Show the chosen series; if it has nothing in this range, whichever one does.
  const active: Series = (series === "fasting" ? fasting : after).length ? series : after.length ? "after" : "fasting";
  const shown = active === "fasting" ? fasting : after;
  const kinds = s.kinds.filter((k) => k.count > 0);

  return (
    <div className="flex flex-col gap-6">
      <Segmented label="Range" value={range} options={RANGES.map(({ key, label }) => ({ key, label }))} onChange={setRange} />

      {s.days < 7 ? (
        <p className="text-[0.9375rem] text-pretty text-ink-soft">
          Trends get clearer after a week of readings. {s.days === 1 ? "1 day" : `${s.days} days`} so far.
        </p>
      ) : null}

      {kinds.length ? (
        <section aria-labelledby="by-check">
          <h2 id="by-check" className="mb-2 text-[0.9375rem] text-ink-soft">
            By check
          </h2>
          <ul className="cloth overflow-hidden rounded-[16px]">
            {kinds.map((k) => (
              <li key={k.kind} className="flex items-center gap-3 border-t border-rule px-4 py-3 first:border-t-0">
                <div className="min-w-0 flex-1">
                  <p className="text-base font-medium">{KIND_LABEL[k.kind]}</p>
                  <p className="text-[0.875rem] text-ink-soft">
                    {k.count === 1 ? "1 reading" : `${k.count} readings`}, range <span className="font-mono tnum">{k.lowest}-{k.highest}</span>
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-base">
                    avg <span className="font-mono tnum">{k.average}</span>
                  </p>
                  <p className="text-[0.875rem] text-ink-soft">
                    <span className="font-mono tnum">{k.above}</span> over <span className="font-mono tnum">{k.target}</span>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="text-base text-ink-soft">No readings in this range yet.</p>
      )}

      {after.length || fasting.length ? (
        <section aria-labelledby="chart" className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <h2 id="chart" className="text-[0.9375rem] text-ink-soft">
              Over time
            </h2>
            {after.length && fasting.length ? (
              <div className="w-48">
                <Segmented label="Readings shown" value={active} options={[{ key: "after", label: "After meals" }, { key: "fasting", label: "Fasting" }]} onChange={setSeries} />
              </div>
            ) : null}
          </div>
          <div className="rounded-[16px] border border-rule bg-paper p-3">
            <SugarChart
              readings={shown}
              target={active === "fasting" ? targets.fastingMax : targets.postMealMax}
              targets={targets}
              tz={tz}
              label={active === "fasting" ? "Fasting readings" : "After-meal readings"}
            />
          </div>
        </section>
      ) : null}

      <section aria-labelledby="over" className="flex flex-col gap-2">
        <h2 id="over" className="text-[0.9375rem] text-ink-soft">
          Over target
        </h2>
        {s.aboveTarget.length ? (
          <ul className="cloth overflow-hidden rounded-[16px]">
            {s.aboveTarget.map(({ reading: x, cls, meal }) => (
              <li key={x.id} className="flex gap-3 border-t border-rule px-4 py-3 first:border-t-0">
                <SugarMark cls={cls} className="mt-0.5 size-[22px]" />
                <div className="min-w-0 flex-1">
                  <p className="text-base">
                    <SugarValue value={x.valueMgdl} cls={cls} /> {kindPhrase(x.kind)}
                  </p>
                  <p className="text-[0.875rem] text-ink-soft">
                    {dayLong(x.careDate)}, {clockLabel(x.measuredAt, tz)}
                  </p>
                  <p className="mt-1 text-[0.875rem] text-pretty">
                    {meal ? (
                      <>
                        {MEAL_LABEL[meal.type]} at {meal.eatenAt ? clockLabel(meal.eatenAt, tz) : "an unknown time"}: {meal.food ?? "no food written down"}
                      </>
                    ) : (
                      <span className="text-ink-soft">No meal logged before it</span>
                    )}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-base text-ink-soft">None in this range.</p>
        )}
      </section>
    </div>
  );
}

export { Segmented };
