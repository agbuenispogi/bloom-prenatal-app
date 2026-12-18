"use client";

import { PlusIcon } from "@phosphor-icons/react/ssr";
import { formatInTimeZone } from "date-fns-tz";
import { classifyReading, dueChecks, KIND_LABEL, primaryCheck, type DiaryDay, type GlucoseKind, type GlucoseTargets, type Reading } from "@/lib/glucose";
import { kindPhrase, statusWord, SugarMark, SugarValue } from "./sugar-mark";

// Today's "Sugar check" row, under Next up: the check that is open now (or coming up), else the latest
// reading. One tap opens the log sheet with the right check already chosen.
export function SugarRow({
  diary,
  readings,
  targets,
  now,
  tz,
  canLog,
  onLog,
}: {
  diary: DiaryDay;
  readings: Reading[];
  targets: GlucoseTargets;
  now: Date;
  tz: string;
  canLog: boolean;
  onLog: (kind: GlucoseKind) => void;
}) {
  const check = primaryCheck(dueChecks(diary, diary.meals, readings, targets, now));
  const last = [...readings].sort((a, b) => a.measuredAt.getTime() - b.measuredAt.getTime()).at(-1) ?? null;
  const clock = (d: Date) => formatInTimeZone(d, tz, "h:mm a");

  let mark: React.ReactNode;
  let detail: React.ReactNode;
  let urgent = false;
  if (check) {
    mark = <SugarMark cls={null} />;
    urgent = check.status !== "upcoming";
    detail = !check.dueAt
      ? "Fasting, before you eat"
      : check.status === "upcoming"
        ? `${KIND_LABEL[check.kind]} at ${clock(check.dueAt)}`
        : `${KIND_LABEL[check.kind]}, due ${clock(check.dueAt)}`;
  } else if (last) {
    const cls = classifyReading(last.valueMgdl, last.kind, targets);
    mark = <SugarMark cls={cls} />;
    const phrase = kindPhrase(last.kind);
    detail = (
      <>
        <SugarValue value={last.valueMgdl} cls={cls} />
        {phrase ? ` ${phrase}` : ""}
        <span className="block">{statusWord(cls)}</span>
      </>
    );
  } else {
    mark = <SugarMark cls={null} />;
    detail = "No readings yet today";
  }

  return (
    <section aria-label="Sugar check" className="cloth mt-3 flex items-center gap-3 rounded-[16px] px-4 py-3.5">
      {mark}
      <div className="min-w-0 flex-1">
        <p className="text-base font-medium leading-snug">Sugar check</p>
        <p className={`tnum mt-0.5 text-[0.875rem] leading-snug ${urgent ? "text-ribbon" : "text-ink-soft"}`}>{detail}</p>
      </div>
      {canLog ? (
        <button
          type="button"
          onClick={() => onLog(check?.kind ?? "other")}
          aria-label="Log blood sugar"
          className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-[12px] bg-accent-soft px-3.5 text-[0.9375rem] font-semibold whitespace-nowrap text-ribbon transition-transform duration-150 active:scale-[0.97]"
        >
          <PlusIcon aria-hidden className="size-4" weight="bold" /> Log
        </button>
      ) : null}
    </section>
  );
}
