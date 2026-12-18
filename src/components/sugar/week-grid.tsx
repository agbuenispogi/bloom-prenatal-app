"use client";

import type { GlucoseTargets, WeekCell, WeekRow } from "@/lib/glucose";
import { buildWeek, summarize, type DiaryDay, type MealEntry, type Reading } from "@/lib/glucose";
import { checkName } from "./format";
import { statusWord, SugarMark, SugarValue } from "./sugar-mark";

export type CellRef = { row: WeekRow; column: Column };
export type Column = "fasting" | "breakfast" | "lunch" | "dinner";
const COLUMNS: { key: Column; label: string; target: (t: GlucoseTargets) => number }[] = [
  { key: "fasting", label: "Fasting", target: (t) => t.fastingMax },
  { key: "breakfast", label: "Breakfast", target: (t) => t.postMealMax },
  { key: "lunch", label: "Lunch", target: (t) => t.postMealMax },
  { key: "dinner", label: "Dinner", target: (t) => t.postMealMax },
];

// The week at a glance, newest day first: one row per care day, fasting then a reading after each meal.
// Fits 375px with no sideways scroll (52px day column + four 1fr columns). Tap a cell for the detail.
export function WeekGrid({ days, targets, onCell }: { days: DiaryDay[]; targets: GlucoseTargets; onCell: (c: CellRef) => void }) {
  const rows = buildWeek(days, targets);
  const readings: Reading[] = days.flatMap((d) => d.readings);
  const meals: MealEntry[] = days.flatMap((d) => d.meals);
  const s = days.length ? summarize(readings, meals, targets, { from: days.at(-1)!.careDate, to: days[0]!.careDate }) : null;
  const top = s?.highestKind ? s.kinds.find((k) => k.kind === s.highestKind)! : null;

  return (
    <div className="flex flex-col gap-3">
      {top ? (
        <p className="text-base">
          {checkName(top.kind)} ran highest this week <span className="text-ink-soft">(avg <span className="font-mono tnum">{top.average}</span>)</span>
        </p>
      ) : null}
      <div className="cloth overflow-hidden rounded-[16px]">
        <table className="w-full table-fixed border-collapse text-left">
          <caption className="sr-only">Blood sugar this week, newest day first. Targets in mg/dL.</caption>
          <colgroup>
            <col className="w-[52px]" />
            <col />
            <col />
            <col />
            <col />
          </colgroup>
          <thead>
            <tr className="border-b border-rule">
              <th scope="col" className="py-2.5 pl-3">
                <span className="sr-only">Day</span>
              </th>
              {COLUMNS.map((c) => (
                <th key={c.key} scope="col" className="px-1 py-2.5 align-bottom text-[0.8125rem] leading-tight font-medium">
                  <span className="block truncate">{c.label}</span>
                  <span className="block font-mono tnum font-normal text-ink-soft">
                    <span aria-hidden>≤</span>
                    <span className="sr-only">target at or below </span>
                    {c.target(targets)}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.careDate} className="border-t border-rule first:border-t-0">
                <th scope="row" className="py-1 pl-3 text-[0.875rem] leading-tight font-medium">
                  <span className="block">{row.label.split(" ")[0]}</span>
                  <span className="block font-mono tnum font-normal text-ink-soft">{row.label.split(" ")[1]}</span>
                </th>
                {COLUMNS.map((c) => (
                  <td key={c.key} className="p-0.5">
                    <Cell cell={row[c.key]} label={`${row.label}, ${c.label}`} onClick={() => onCell({ row, column: c.key })} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Cell({ cell, label, onClick }: { cell: WeekCell; label: string; onClick: () => void }) {
  const r = cell.reading;
  const spoken = r ? `${label}: ${r.valueMgdl} mg/dL, ${statusWord(cell.cls).toLowerCase()}${cell.extra ? `, ${cell.extra + 1} readings` : ""}` : `${label}: no reading${cell.food ? ", meal logged" : ""}`;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={spoken}
      className="flex min-h-12 w-full items-center gap-1 rounded-[10px] px-1.5 text-left transition-transform duration-150 active:scale-[0.97] active:bg-paper-sunk"
    >
      <SugarMark cls={r ? cell.cls : null} className="size-4" />
      {r ? <SugarValue value={r.valueMgdl} cls={cell.cls} unit={false} className="text-[0.9375rem]" /> : null}
      {cell.extra ? <span className="text-[0.75rem] text-ink-soft">+{cell.extra}</span> : null}
    </button>
  );
}
