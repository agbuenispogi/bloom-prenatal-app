"use client";

import { DownloadSimpleIcon, ForkKnifeIcon, PencilSimpleIcon, TrashIcon, XIcon } from "@phosphor-icons/react/ssr";
import { useId, useRef, useState } from "react";
import { classifyReading, type DiaryDay, type GlucoseTargets, type MealEntry, type Reading } from "@/lib/glucose";
import { clockLabel, dayLong, MEAL_LABEL } from "./format";
import { kindPhrase, LOW_NOTE, statusWord, SugarMark, SugarValue } from "./sugar-mark";

type Entry = { at: Date; meal: MealEntry; reading?: never } | { at: Date; reading: Reading; meal?: never };

// Everything she logged, day by day: meals with what she ate and readings, in time order.
// Readings can be corrected or deleted (with a confirm). Export CSV for her OB.
export function DiaryLog({
  days,
  readings,
  targets,
  tz,
  canLog,
  exportHref,
  onEdit,
  onDelete,
}: {
  days: DiaryDay[];
  readings: Reading[];
  targets: GlucoseTargets;
  tz: string;
  canLog: boolean;
  exportHref: string | null;
  onEdit: (r: Reading) => void;
  onDelete: (r: Reading) => void;
}) {
  const confirmTitle = useId();
  const confirm = useRef<HTMLDialogElement>(null);
  const [doomed, setDoomed] = useState<Reading | null>(null);
  const groups = days
    .map((d) => {
      const entries: Entry[] = [
        ...d.meals.filter((m) => m.eatenAt).map((m) => ({ at: m.eatenAt!, meal: m })),
        ...readings.filter((r) => r.careDate === d.careDate).map((r) => ({ at: r.measuredAt, reading: r })),
      ].sort((a, b) => a.at.getTime() - b.at.getTime());
      return { careDate: d.careDate, entries };
    })
    .filter((g) => g.entries.length);

  return (
    <div className="flex flex-col gap-6">
      {exportHref ? (
        <a
          href={exportHref}
          download
          className="flex min-h-12 items-center justify-center gap-2 self-start rounded-[14px] border border-rule bg-card px-4 text-base font-medium text-ink transition-transform duration-150 active:scale-[0.98]"
        >
          <DownloadSimpleIcon aria-hidden className="size-5" /> Export CSV
        </a>
      ) : null}

      {groups.length === 0 ? <p className="text-base text-ink-soft">Nothing logged yet.</p> : null}

      {groups.map((g) => (
        <section key={g.careDate} aria-label={dayLong(g.careDate)}>
          <h2 className="mb-2 text-[0.9375rem] text-ink-soft">{dayLong(g.careDate)}</h2>
          <ol className="cloth overflow-hidden rounded-[16px]">
            {g.entries.map((e) =>
              e.meal ? (
                <li key={`m-${e.meal.id}`} className="flex gap-3 border-t border-rule px-4 py-3 first:border-t-0">
                  <ForkKnifeIcon aria-hidden className="mt-0.5 size-5 shrink-0 text-ink-soft" />
                  <div className="min-w-0 flex-1">
                    <p className="text-base">
                      <span className="font-medium">{MEAL_LABEL[e.meal.type]}</span> <span className="font-mono tnum text-[0.875rem] text-ink-soft">{clockLabel(e.at, tz)}</span>
                    </p>
                    <p className="text-[0.9375rem] text-pretty text-ink-soft">{e.meal.food ?? "No food written down"}</p>
                  </div>
                </li>
              ) : (
                <ReadingRow key={`r-${e.reading.id}`} r={e.reading} targets={targets} tz={tz} canLog={canLog} onEdit={onEdit} onDelete={(r) => {
                  setDoomed(r);
                  confirm.current?.showModal();
                }} />
              ),
            )}
          </ol>
        </section>
      ))}

      <dialog
        ref={confirm}
        aria-labelledby={confirmTitle}
        onClose={() => setDoomed(null)}
        className="m-auto w-[min(22rem,calc(100%-2.5rem))] rounded-[20px] border border-rule bg-paper p-0 text-ink backdrop:bg-[rgb(24_24_27/0.4)]"
      >
        {doomed ? (
          <div className="flex flex-col gap-4 p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 id={confirmTitle} className="font-serif text-xl">
                Delete this reading?
              </h2>
              <button type="button" onClick={() => confirm.current?.close()} aria-label="Close" className="-mt-2 -mr-2 flex size-11 items-center justify-center rounded-full text-ink-soft">
                <XIcon aria-hidden className="size-5" />
              </button>
            </div>
            <p className="text-base text-pretty">
              <SugarValue value={doomed.valueMgdl} cls={null} /> {kindPhrase(doomed.kind)}, {dayLong(doomed.careDate)} at {clockLabel(doomed.measuredAt, tz)}. This can&apos;t be undone.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => confirm.current?.close()} className="min-h-12 rounded-[14px] border border-rule bg-card text-base font-medium">
                Keep it
              </button>
              <button
                type="button"
                onClick={() => {
                  onDelete(doomed);
                  confirm.current?.close();
                }}
                className="min-h-12 rounded-[14px] bg-ribbon-fill text-base font-semibold text-ribbon-fill-ink active:bg-ribbon-press"
              >
                Delete
              </button>
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}

function ReadingRow({ r, targets, tz, canLog, onEdit, onDelete }: { r: Reading; targets: GlucoseTargets; tz: string; canLog: boolean; onEdit: (r: Reading) => void; onDelete: (r: Reading) => void }) {
  const cls = classifyReading(r.valueMgdl, r.kind, targets);
  const phrase = kindPhrase(r.kind);
  return (
    <li className="flex gap-3 border-t border-rule py-3 pr-2 pl-4 first:border-t-0">
      <SugarMark cls={cls} className="mt-0.5 size-5" />
      <div className="min-w-0 flex-1">
        <p className="text-base">
          <SugarValue value={r.valueMgdl} cls={cls} />
          {phrase ? ` ${phrase}` : ""}
        </p>
        <p className="text-[0.875rem] text-ink-soft">
          <span className="font-mono tnum">{clockLabel(r.measuredAt, tz)}</span>, {statusWord(cls).toLowerCase()}
        </p>
        {cls === "low" ? <p className="text-[0.875rem]">{LOW_NOTE}</p> : null}
        {r.notes ? <p className="mt-1 text-[0.875rem] text-pretty">{r.notes}</p> : null}
      </div>
      {canLog ? (
        <div className="flex shrink-0 items-start">
          <button type="button" onClick={() => onEdit(r)} aria-label={`Edit ${r.valueMgdl}${phrase ? ` ${phrase}` : ""}`} className="flex size-11 items-center justify-center rounded-[12px] text-ink-soft">
            <PencilSimpleIcon aria-hidden className="size-5" />
          </button>
          <button type="button" onClick={() => onDelete(r)} aria-label={`Delete ${r.valueMgdl}${phrase ? ` ${phrase}` : ""}`} className="flex size-11 items-center justify-center rounded-[12px] text-ink-soft">
            <TrashIcon aria-hidden className="size-5" />
          </button>
        </div>
      ) : null}
    </li>
  );
}
