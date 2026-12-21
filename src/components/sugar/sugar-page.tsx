"use client";

import { PlusIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useRef, useState } from "react";
import { UndoToast } from "@/components/day/undo-toast";
import { addDays, type CareDate } from "@/lib/engine";
import type { DiaryDay, GlucoseKind, GlucoseTargets, Reading } from "@/lib/glucose";
import { CellSheet } from "./cell-sheet";
import { DiaryLog } from "./diary-log";
import { LogReadingSheet, type ReadingSheetHandle } from "./log-reading-sheet";
import { Segmented, Trends } from "./trends";
import { useSugar, type SugarSave } from "./use-sugar";
import { WeekGrid, type CellRef } from "./week-grid";

export type SugarView = "week" | "trends" | "log";
const VIEWS: { key: SugarView; label: string }[] = [
  { key: "week", label: "Week" },
  { key: "trends", label: "Trends" },
  { key: "log", label: "Log" },
];

// Every care day from `today` back to `from`, with the (optimistic) readings placed on their day.
function withReadings(days: DiaryDay[], readings: Reading[], today: CareDate, from: CareDate): DiaryDay[] {
  const out: DiaryDay[] = [];
  for (let d = today; d >= from; d = addDays(d, -1)) {
    const day = days.find((x) => x.careDate === d);
    out.push({ careDate: d, meals: day?.meals ?? [], readings: readings.filter((r) => r.careDate === d) });
  }
  return out;
}

export function SugarPage({
  days,
  targets,
  tz,
  dayStart,
  today,
  canLog,
  viewer,
  initialView = "week",
  save,
  exportHref,
  settingsHref = "/settings/sugar",
}: {
  days: DiaryDay[];
  targets: GlucoseTargets;
  tz: string;
  dayStart: string;
  today: CareDate;
  canLog: boolean;
  viewer: "patient" | "caregiver";
  initialView?: SugarView;
  save: SugarSave;
  exportHref: string | null;
  settingsHref?: string;
}) {
  const [view, setView] = useState<SugarView>(initialView);
  const [cell, setCell] = useState<CellRef | null>(null);
  const sheet = useRef<ReadingSheetHandle>(null);
  const base = days.flatMap((d) => d.readings);
  const s = useSugar(base, save);
  const oldest = days.at(-1)?.careDate ?? today;
  const all = withReadings(days, s.readings, today, oldest < addDays(today, -6) ? oldest : addDays(today, -6));
  const week = all.slice(0, 7);
  const empty = s.readings.length === 0 && !days.some((d) => d.meals.some((m) => m.food));
  const open = (o: { kind?: GlucoseKind; editing?: Reading }) => {
    setCell(null);
    sheet.current?.open(o);
  };
  const your = viewer === "patient" ? "your" : "her";

  return (
    <div className="mx-auto w-full max-w-[720px] px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-12 sm:px-6">
      <header className="flex items-start justify-between gap-4 pb-4 md:flex-col md:justify-start md:gap-3">
        <div>
          <h1 className="font-serif text-[1.75rem] leading-tight">Sugar</h1>
          <p className="mt-1 text-[0.9375rem] text-ink-soft">
            Blood sugar and food, for {your} OB.{" "}
            <Link href={settingsHref} className="text-ink underline decoration-rule">
              Targets
            </Link>
          </p>
        </div>
        {canLog && !empty ? (
          <button
            type="button"
            onClick={() => open({ kind: "other" })}
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-[12px] bg-ribbon-fill px-3.5 text-[0.9375rem] font-semibold text-ribbon-fill-ink transition-transform duration-150 active:scale-[0.97] active:bg-ribbon-press"
          >
            <PlusIcon aria-hidden className="size-4" weight="bold" /> Log reading
          </button>
        ) : null}
      </header>

      {empty ? (
        <section aria-labelledby="first-run" className="cloth mb-6 flex flex-col gap-3 rounded-[20px] p-5">
          <h2 id="first-run" className="font-serif text-xl">
            {viewer === "patient" ? "Your" : "Her"} sugar diary
          </h2>
          <p className="text-base text-pretty text-ink-soft">
            Log a fasting reading in the morning and one about an hour after each meal. Bloom keeps them next to what {viewer === "patient" ? "you" : "she"} ate, ready to show {your} OB.
          </p>
          <p className="text-[0.9375rem] text-ink-soft">
            Targets: fasting at or below <span className="font-mono tnum">{targets.fastingMax}</span>, after meals at or below <span className="font-mono tnum">{targets.postMealMax}</span> mg/dL.
          </p>
          {canLog ? (
            <button
              type="button"
              onClick={() => open({ kind: "fasting" })}
              className="mt-1 flex min-h-[52px] items-center justify-center gap-2 rounded-[14px] bg-ribbon-fill px-6 text-base font-semibold text-ribbon-fill-ink active:bg-ribbon-press"
            >
              <PlusIcon aria-hidden className="size-5" weight="bold" /> Log first reading
            </button>
          ) : null}
        </section>
      ) : null}

      <div className="mb-5">
        <Segmented label="View" value={view} options={VIEWS} onChange={setView} />
      </div>

      {view === "week" ? <WeekGrid days={week} targets={targets} onCell={setCell} /> : null}
      {view === "trends" ? <Trends days={all} readings={s.readings} targets={targets} tz={tz} today={today} /> : null}
      {view === "log" ? (
        <DiaryLog
          days={all}
          readings={s.readings}
          targets={targets}
          tz={tz}
          canLog={canLog}
          exportHref={exportHref}
          onEdit={(r) => open({ editing: r })}
          onDelete={(r) => s.remove(r.id)}
        />
      ) : null}

      <CellSheet
        cell={cell}
        readings={s.readings}
        days={all}
        targets={targets}
        tz={tz}
        canLog={canLog}
        isToday={cell?.row.careDate === today}
        onClose={() => setCell(null)}
        onEdit={(r) => open({ editing: r })}
        onLog={(k) => open({ kind: k })}
      />
      <LogReadingSheet ref={sheet} targets={targets} tz={tz} dayStart={dayStart} careDate={today} onLog={s.log} onEdit={s.edit} />
      <UndoToast toast={s.toast} onUndo={s.undo} onDismiss={s.dismiss} />
    </div>
  );
}
