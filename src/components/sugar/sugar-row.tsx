"use client";

import { PlusIcon } from "@phosphor-icons/react/ssr";
import { formatInTimeZone } from "date-fns-tz";
import { classifyReading, dueChecks, KIND_LABEL, primaryCheck, targetFor, type DiaryDay, type DueCheck, type GlucoseKind, type GlucoseTargets, type Reading } from "@/lib/glucose";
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
  onOpen,
}: {
  diary: DiaryDay;
  readings: Reading[];
  targets: GlucoseTargets;
  now: Date;
  tz: string;
  canLog: boolean;
  onLog: (kind: GlucoseKind) => void;
  onOpen?: (readingId: string) => void;
}) {
  const checks = dueChecks(diary, diary.meals, readings, targets, now);
  const check = primaryCheck(checks);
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
    <section aria-label="Sugar check" className="cloth mt-3 rounded-[16px] px-4 py-3.5">
      <div className="flex items-center gap-3">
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
      </div>
      <DayStrip
        readings={readings.filter((r) => r.careDate === diary.careDate)}
        checks={checks}
        targets={targets}
        clock={clock}
        onLog={canLog ? onLog : undefined}
        onOpen={canLog ? onOpen : undefined}
      />
    </section>
  );
}

const SLOTS: { kind: GlucoseKind; label: string }[] = [
  { kind: "fasting", label: "Fasting" },
  { kind: "after_breakfast", label: "Breakfast" },
  { kind: "after_lunch", label: "Lunch" },
  { kind: "after_dinner", label: "Dinner" },
];

// The day at a glance: one slot per check, with the number, its mark, the time, and a small gauge of how
// close it sits to her target. Empty slots say when the check is due. Tap a slot to log or change it.
function DayStrip({
  readings,
  checks,
  targets,
  clock,
  onLog,
  onOpen,
}: {
  readings: Reading[];
  checks: DueCheck[];
  targets: GlucoseTargets;
  clock: (d: Date) => string;
  onLog?: (kind: GlucoseKind) => void;
  onOpen?: (readingId: string) => void;
}) {
  return (
    <ul aria-label="Today's checks" className="mt-3 grid grid-cols-4 gap-1.5">
      {SLOTS.map(({ kind, label }) => {
        const r = readings.filter((x) => x.kind === kind).sort((a, b) => b.measuredAt.getTime() - a.measuredAt.getTime())[0];
        const open = checks.find((c) => c.kind === kind) ?? null;
        const body = r ? <Filled r={r} label={label} targets={targets} clock={clock} /> : <Empty label={label} open={open} clock={clock} />;
        const tap = r ? (onOpen ? () => onOpen(r.id) : undefined) : onLog ? () => onLog(kind) : undefined;
        const urgent = !r && open && open.status !== "upcoming";
        const cls = `flex h-full w-full flex-col rounded-[12px] px-2 pt-2 pb-2.5 text-left ${urgent ? "bg-accent-soft" : "bg-paper-sunk"}`;
        return (
          <li key={kind}>
            {tap ? (
              <button type="button" onClick={tap} aria-haspopup="dialog" className={`${cls} transition-transform duration-150 active:scale-[0.97]`}>
                {body}
              </button>
            ) : (
              <div className={cls}>{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Filled({ r, label, targets, clock }: { r: Reading; label: string; targets: GlucoseTargets; clock: (d: Date) => string }) {
  const cls = classifyReading(r.valueMgdl, r.kind, targets);
  const target = targetFor(r.kind, targets);
  return (
    <>
      <span className="truncate text-[0.75rem] leading-tight text-ink-soft">{label}</span>
      <span className="mt-1 flex items-center gap-1">
        <span className={`font-mono tnum text-[1.25rem] leading-none ${cls === "in_range" ? "font-medium" : "font-semibold"}`}>{r.valueMgdl}</span>
        <SugarMark cls={cls} className="size-[15px]" />
      </span>
      <span className="sr-only"> mg/dL, {statusWord(cls)}, target at or below {target}, at </span>
      <span className="tnum mt-1 truncate text-[0.75rem] leading-tight text-ink-soft">{clock(r.measuredAt)}</span>
      <Gauge value={r.valueMgdl} target={target} targets={targets} ok={cls === "in_range"} />
    </>
  );
}

function Empty({ label, open, clock }: { label: string; open: DueCheck | null; clock: (d: Date) => string }) {
  const urgent = open !== null && open.status !== "upcoming";
  const word = !open ? null : open.status === "upcoming" ? "Next" : open.status === "due" ? "Due" : "Late";
  const when = !open ? null : open.dueAt ? clock(open.dueAt) : "Now";
  return (
    <>
      <span className="truncate text-[0.75rem] leading-tight text-ink-soft">{label}</span>
      {word ? (
        <span className={`mt-1 text-[1.0625rem] leading-[1.25rem] font-semibold ${urgent ? "text-ribbon" : "text-ink"}`}>{word}</span>
      ) : (
        <span aria-hidden className="mt-1 font-mono text-[1.25rem] leading-none text-ink-soft/60">
          &ndash;
        </span>
      )}
      <span className="sr-only">{word ? " " : ", no reading"}</span>
      <span className={`tnum mt-1 truncate text-[0.75rem] leading-tight ${urgent ? "font-medium text-ribbon" : "text-ink-soft"}`}>
        {when ?? <span aria-hidden>&nbsp;</span>}
      </span>
      <span aria-hidden className="mt-2 block h-1 rounded-full border border-dashed border-rule" />
    </>
  );
}

// A thin scale from her low alert to well past the target: the stretch up to the target is tinted, a tick
// marks the target, and the dot is the reading. Decorative; the words say the same for screen readers.
function Gauge({ value, target, targets, ok }: { value: number; target: number; targets: GlucoseTargets; ok: boolean }) {
  const lo = targets.lowAlert;
  const hi = target + targets.aboveBand * 2;
  const pos = (v: number) => Math.min(1, Math.max(0, (v - lo) / (hi - lo))) * 100;
  return (
    <span aria-hidden className="relative mt-2 block h-1 rounded-full bg-rule">
      <span className="absolute inset-y-0 left-0 rounded-full bg-ribbon/25" style={{ width: `${pos(target)}%` }} />
      <span
        className={`absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-paper-sunk ${ok ? "bg-ribbon" : "bg-warn"}`}
        style={{ left: `${pos(value)}%` }}
      />
      <span className="absolute -top-[4px] h-3 w-[1.5px] -translate-x-1/2 rounded-full bg-ink" style={{ left: `${pos(target)}%` }} />
    </span>
  );
}
