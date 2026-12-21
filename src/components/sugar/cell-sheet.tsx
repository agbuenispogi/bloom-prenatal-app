"use client";

import { PencilSimpleIcon, PlusIcon, XIcon } from "@phosphor-icons/react/ssr";
import { useEffect, useId, useRef } from "react";
import { addDays } from "@/lib/engine";
import { classifyReading, foodAfterLastCheck, KIND_LABEL, lastCheckAt, targetFor, type DiaryDay, type GlucoseKind, type GlucoseTargets, type Reading } from "@/lib/glucose";
import { clockLabel, dayLong, MEAL_LABEL } from "./format";
import { LOW_NOTE, statusWord, SugarMark, SugarValue } from "./sugar-mark";
import type { CellRef } from "./week-grid";

const KIND_OF = { fasting: "fasting", breakfast: "after_breakfast", lunch: "after_lunch", dinner: "after_dinner" } as const;

// One cell of the week: every reading of that check on that day, and what she ate before it.
export function CellSheet({
  cell,
  readings,
  days,
  targets,
  tz,
  canLog,
  isToday,
  onClose,
  onEdit,
  onLog,
}: {
  cell: CellRef | null;
  readings: Reading[];
  days: DiaryDay[];
  targets: GlucoseTargets;
  tz: string;
  canLog: boolean;
  isToday: boolean;
  onClose: () => void;
  onEdit: (r: Reading) => void;
  onLog: (k: GlucoseKind) => void;
}) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (cell && !d.open) d.showModal();
    if (!cell && d.open) d.close();
  }, [cell]);

  const kind: GlucoseKind | null = cell ? KIND_OF[cell.column] : null;
  const mine = cell && kind ? readings.filter((r) => r.careDate === cell.row.careDate && r.kind === kind).sort((a, b) => a.measuredAt.getTime() - b.measuredAt.getTime()) : [];
  const meal = cell && cell.column !== "fasting" ? cell.row[cell.column] : null;
  // Food after the previous day's last check is the last food before this fasting check. Snacks after
  // this day's last check move there too, so the dinner sheet lists only what came before it.
  const prevDate = cell ? addDays(cell.row.careDate, -1) : null;
  const nightBefore =
    cell?.column === "fasting" && prevDate ? foodAfterLastCheck(prevDate, days.find((d) => d.careDate === prevDate)?.meals ?? [], readings) : [];
  const lastCheck = cell ? lastCheckAt(cell.row.careDate, readings) : null;
  const snacks = cell ? cell.row.snacks.filter((x) => !lastCheck || x.eatenAt <= lastCheck) : [];
  const laterSnacks = cell ? cell.row.snacks.length - snacks.length : 0;

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-0 mt-auto w-full max-w-none rounded-t-[24px] border-t border-rule bg-paper p-0 text-ink backdrop:bg-[rgb(24_24_27/0.4)] sm:m-auto sm:max-w-md sm:rounded-[20px] sm:border"
    >
      {cell && kind ? (
        <div className="settle-in flex flex-col gap-5 px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id={titleId} className="font-serif text-2xl">
                {KIND_LABEL[kind]}
              </h2>
              <p className="text-base text-ink-soft">{dayLong(cell.row.careDate)}</p>
            </div>
            <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="-mr-2 flex size-12 items-center justify-center rounded-full text-ink-soft">
              <XIcon aria-hidden className="size-6" />
            </button>
          </div>

          {mine.length ? (
            <ul className="cloth overflow-hidden rounded-[16px]">
              {mine.map((r) => {
                const cls = classifyReading(r.valueMgdl, r.kind, targets);
                return (
                  <li key={r.id} className="flex items-center gap-3 border-t border-rule px-4 py-3 first:border-t-0">
                    <SugarMark cls={cls} />
                    <div className="min-w-0 flex-1">
                      <p className="text-lg">
                        <SugarValue value={r.valueMgdl} cls={cls} />
                      </p>
                      <p className="text-[0.875rem] text-ink-soft">
                        {statusWord(cls)}, {clockLabel(r.measuredAt, tz)}
                      </p>
                      {cls === "low" ? <p className="text-[0.875rem]">{LOW_NOTE}</p> : null}
                      {r.notes ? <p className="mt-1 text-[0.875rem] text-pretty">{r.notes}</p> : null}
                    </div>
                    {canLog ? (
                      <button type="button" onClick={() => onEdit(r)} aria-label={`Edit ${r.valueMgdl} reading`} className="flex size-11 shrink-0 items-center justify-center rounded-[12px] text-ink-soft">
                        <PencilSimpleIcon aria-hidden className="size-5" />
                      </button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="flex items-center gap-2 text-base text-ink-soft">
              <SugarMark cls={null} /> No reading
            </p>
          )}

          <p className="text-[0.9375rem] text-ink-soft">
            Target: at or below <span className="font-mono tnum">{targetFor(kind, targets)}</span> mg/dL
          </p>

          {nightBefore.length ? (
            <section aria-label="Ate after the last check" className="flex flex-col gap-1">
              <h3 className="text-[0.9375rem] text-ink-soft">Ate after the last check on {dayLong(prevDate!)}</h3>
              <ul className="flex flex-col gap-1">
                {nightBefore.map((m) => (
                  <li key={m.eatenAt.toISOString()} className="text-base text-pretty">
                    <span className="font-mono tnum text-ink-soft">{clockLabel(m.eatenAt, tz)}</span> {m.food ?? MEAL_LABEL[m.type]}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {cell.column !== "fasting" ? (
            <section aria-label="What she ate" className="flex flex-col gap-1">
              <h3 className="text-[0.9375rem] text-ink-soft">{MEAL_LABEL[cell.column]}</h3>
              {meal?.mealAt ? (
                <p className="text-base text-pretty">
                  <span className="font-mono tnum text-ink-soft">{clockLabel(meal.mealAt, tz)}</span> {meal.food ?? "No food written down"}
                </p>
              ) : (
                <p className="text-base text-ink-soft">Not logged</p>
              )}
            </section>
          ) : null}

          {snacks.length && cell.column === "dinner" ? (
            <section aria-label="Snacks" className="flex flex-col gap-1">
              <h3 className="text-[0.9375rem] text-ink-soft">Snacks that day</h3>
              <ul className="flex flex-col gap-1">
                {snacks.map((s) => (
                  <li key={s.eatenAt.toISOString()} className="text-base text-pretty">
                    <span className="font-mono tnum text-ink-soft">{clockLabel(s.eatenAt, tz)}</span> {s.food ?? "Snack"}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {laterSnacks && cell.column === "dinner" ? (
            <p className="text-[0.9375rem] text-ink-soft">
              {laterSnacks === 1 ? "1 snack" : `${laterSnacks} snacks`} after the last check {laterSnacks === 1 ? "shows" : "show"} with {dayLong(addDays(cell.row.careDate, 1))}&rsquo;s fasting check.
            </p>
          ) : null}

          {canLog && isToday ? (
            <button
              type="button"
              onClick={() => onLog(kind)}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-ribbon-fill px-6 text-base font-semibold text-ribbon-fill-ink transition-transform duration-150 active:scale-[0.985]"
            >
              <PlusIcon aria-hidden className="size-5" weight="bold" /> Log {KIND_LABEL[kind].toLowerCase()}
            </button>
          ) : null}
        </div>
      ) : null}
    </dialog>
  );
}
