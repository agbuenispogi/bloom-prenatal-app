"use client";

import { DropIcon, XIcon } from "@phosphor-icons/react/ssr";
import { formatInTimeZone } from "date-fns-tz";
import { useId, useImperativeHandle, useRef, useState, type Ref } from "react";
import { wallTime, type CareDate } from "@/lib/engine";
import { CLASS_LABEL, classifyReading, KIND_LABEL, KINDS, targetFor, type GlucoseKind, type GlucoseTargets, type Reading } from "@/lib/glucose";
import { LOW_NOTE, SugarMark } from "./sugar-mark";

export type ReadingSheetHandle = { open: (o?: { kind?: GlucoseKind; editing?: Reading }) => void };
type When = "now" | "earlier";

function Chip({ name, value, checked, onChange, children }: { name: string; value: string; checked: boolean; onChange: () => void; children: React.ReactNode }) {
  return (
    <label
      className={`relative flex min-h-11 cursor-pointer items-center justify-center rounded-[12px] border px-3.5 text-center text-[0.9375rem] transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ribbon ${checked ? "border-transparent bg-ribbon-fill font-semibold text-ribbon-fill-ink" : "border-rule bg-card text-ink"}`}
    >
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} className="sr-only" />
      {children}
    </label>
  );
}

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `00000000-0000-4000-8000-${Date.now().toString(16).padStart(12, "0").slice(-12)}`);

// The blood sugar sheet: which check, the number (big, mono), live status against her OB's target, when, a note.
// From Today it is 2 taps plus typing: Log, then Save. Also used to correct a reading.
export function LogReadingSheet({
  ref,
  targets,
  tz,
  dayStart,
  careDate,
  onLog,
  onEdit,
}: {
  ref: Ref<ReadingSheetHandle>;
  targets: GlucoseTargets;
  tz: string;
  dayStart: string;
  careDate: CareDate; // today's care day, for new readings
  onLog: (r: Reading, time?: string) => void;
  onEdit: (r: Reading, time: string) => void;
}) {
  const titleId = useId();
  const valueId = useId();
  const hintId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState<Reading | null>(null);
  const [kind, setKind] = useState<GlucoseKind>("other");
  const [value, setValue] = useState("");
  const [when, setWhen] = useState<When>("now");
  const [time, setTime] = useState("00:00");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);

  useImperativeHandle(ref, () => ({
    // Called straight from the tap, so iPhone opens the number keyboard.
    open: (o = {}) => {
      const r = o.editing ?? null;
      setEditing(r);
      setKind(r?.kind ?? o.kind ?? "other");
      setValue(r ? String(r.valueMgdl) : "");
      setWhen(r ? "earlier" : "now");
      setTime(formatInTimeZone(r?.measuredAt ?? new Date(), tz, "HH:mm"));
      setNotes(r?.notes ?? "");
      setError(null);
      dialog.current?.showModal();
      input.current?.focus();
    },
  }));

  const n = /^\d{2,3}$/.test(value) ? Number(value) : null;
  const valid = n !== null && n >= 20 && n <= 600;
  const cls = valid ? classifyReading(n, kind, targets) : null;
  const target = targetFor(kind, targets);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) {
      setError("Enter a number between 20 and 600.");
      input.current?.focus();
      return;
    }
    const day = editing?.careDate ?? careDate;
    const measuredAt = when === "earlier" ? wallTime(day, time, tz, dayStart) : new Date();
    if (measuredAt.getTime() > Date.now() + 60_000) {
      setError("Pick a time earlier today, not in the future.");
      return;
    }
    const reading: Reading = {
      id: editing?.id ?? newId(),
      careDate: day,
      kind,
      valueMgdl: n,
      measuredAt,
      mealLogId: editing?.mealLogId ?? null,
      notes: notes.trim() || null,
    };
    if (editing) onEdit(reading, when === "earlier" ? time : formatInTimeZone(measuredAt, tz, "HH:mm"));
    else onLog(reading, when === "earlier" ? time : undefined);
    dialog.current?.close();
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="m-0 mt-auto w-full max-w-none rounded-t-[24px] border-t border-rule bg-paper p-0 text-ink backdrop:bg-[rgb(24_24_27/0.4)] sm:m-auto sm:max-w-md sm:rounded-[20px] sm:border"
    >
      <form onSubmit={submit} noValidate className="settle-in flex flex-col gap-5 px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="flex items-center justify-between">
          <h2 id={titleId} className="font-serif text-2xl">
            {editing ? "Edit reading" : "Log blood sugar"}
          </h2>
          <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="-mr-2 flex size-12 items-center justify-center rounded-full text-ink-soft">
            <XIcon aria-hidden className="size-6" />
          </button>
        </div>

        <fieldset>
          <legend className="mb-2 text-base text-ink-soft">Which check?</legend>
          <div className="flex flex-wrap gap-2">
            {KINDS.map((k) => (
              <Chip key={k} name="kind" value={k} checked={kind === k} onChange={() => setKind(k)}>
                {KIND_LABEL[k]}
              </Chip>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-col gap-2">
          <label htmlFor={valueId} className="text-base text-ink-soft">
            Blood sugar
          </label>
          <div className="flex items-baseline gap-3">
            <input
              ref={input}
              id={valueId}
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete="off"
              enterKeyHint="done"
              maxLength={3}
              value={value}
              onChange={(e) => {
                setValue(e.target.value.replace(/\D/g, "").slice(0, 3));
                setError(null);
              }}
              aria-describedby={hintId}
              aria-invalid={error ? true : undefined}
              className="tnum h-[4.5rem] w-[8.5rem] rounded-[12px] border border-rule bg-card px-4 font-mono text-[3rem] leading-none text-ink"
            />
            <span className="text-lg text-ink-soft">mg/dL</span>
          </div>
          <div id={hintId} aria-live="polite" className="flex flex-col gap-1 text-[0.9375rem]">
            {cls ? (
              <p className="flex items-center gap-2 font-medium">
                <SugarMark cls={cls} className="size-5" />
                {CLASS_LABEL[cls]}
              </p>
            ) : null}
            {cls === "low" ? <p className="text-ink">{LOW_NOTE}</p> : null}
            <p className="text-ink-soft">
              Target: at or below <span className="font-mono tnum">{target}</span> mg/dL
            </p>
          </div>
          {error ? (
            <p role="alert" className="text-base text-ribbon">
              {error}
            </p>
          ) : null}
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-base text-ink-soft">When?</legend>
          <div className="flex gap-2">
            {editing ? null : (
              <Chip name="when" value="now" checked={when === "now"} onChange={() => setWhen("now")}>
                Now
              </Chip>
            )}
            <Chip name="when" value="earlier" checked={when === "earlier"} onChange={() => setWhen("earlier")}>
              {editing ? "Time" : "Custom time"}
            </Chip>
          </div>
          {when === "earlier" ? (
            <label className="mt-1 flex flex-col gap-1.5 text-base text-ink-soft">
              What time?
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} required className="tnum min-h-12 rounded-[12px] border border-rule bg-card px-4 text-base text-ink" />
            </label>
          ) : null}
        </fieldset>

        <label className="flex flex-col gap-1.5 text-base text-ink-soft">
          Note (optional)
          <input
            value={notes}
            onChange={(e) => setNotes(e.target.value.slice(0, 300))}
            placeholder="How you felt, a walk after eating"
            className="min-h-12 rounded-[12px] border border-rule bg-card px-4 text-base text-ink placeholder:text-ink-soft"
          />
        </label>

        <button
          type="submit"
          className="flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-[14px] bg-ribbon-fill px-6 text-base font-semibold text-ribbon-fill-ink transition-[background-color,transform] duration-150 active:scale-[0.985] active:bg-ribbon-press"
        >
          <DropIcon aria-hidden className="size-6" />
          {editing ? "Save changes" : "Save reading"}
        </button>
      </form>
    </dialog>
  );
}
