import { ArrowDownIcon, CaretCircleUpIcon, CheckCircleIcon, CircleDashedIcon, WarningIcon } from "@phosphor-icons/react/ssr";
import { CLASS_LABEL, KIND_LABEL, type GlucoseKind, type ReadingClass } from "@/lib/glucose";

// Status by shape, never colour alone: filled check = within target, ring with a caret = a little above,
// warning = above, down arrow = below the low alert, dashed ring = no reading yet.
export function SugarMark({ cls, className = "size-[22px]" }: { cls: ReadingClass | null; className?: string }) {
  const c = `${className} shrink-0`;
  switch (cls) {
    case "in_range":
      return <CheckCircleIcon aria-hidden weight="fill" className={`${c} text-ribbon`} />;
    case "a_little_above":
      return <CaretCircleUpIcon aria-hidden className={`${c} text-warn`} />;
    case "above":
      return <WarningIcon aria-hidden className={`${c} text-warn`} />;
    case "low":
      return <ArrowDownIcon aria-hidden weight="bold" className={`${c} text-warn`} />;
    default:
      return <CircleDashedIcon aria-hidden className={`${c} text-ink-soft`} />;
  }
}

export const NO_READING = "No reading";
export const statusWord = (cls: ReadingClass | null) => (cls ? CLASS_LABEL[cls] : NO_READING);

// A reading's number in Geist Mono with "mg/dL" in ink-soft; above-target numbers are semibold.
export function SugarValue({ value, cls, unit = true, className = "" }: { value: number; cls: ReadingClass | null; unit?: boolean; className?: string }) {
  return (
    <span className={`whitespace-nowrap ${className}`}>
      <span className={`font-mono tnum ${cls === "above" ? "font-semibold" : ""}`}>{value}</span>
      {unit ? <span className="ml-1 text-[0.8125em] text-ink-soft">mg/dL</span> : null}
    </span>
  );
}

// "after lunch", "fasting"; "other" readings have no phrase.
export const kindPhrase = (k: GlucoseKind) => (k === "other" ? "" : KIND_LABEL[k].toLowerCase());

export const LOW_NOTE = "Follow your OB's instructions.";
