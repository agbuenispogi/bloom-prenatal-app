import { AlarmIcon, CheckCircleIcon, CircleIcon, ProhibitIcon, WarningCircleIcon } from "@phosphor-icons/react/ssr";
import type { ItemState } from "@/lib/engine";
import type { Tab } from "@/lib/view/home";

// Each medicine's colour swatch (Settings).
export function MedTab({ tab, className = "" }: { tab: Tab; className?: string }) {
  return <span aria-hidden className={`inline-block h-6 w-2.5 shrink-0 rounded-full ${className}`} style={{ background: `var(--tab-${tab})` }} />;
}

// State is carried by form, not colour alone: filled check = done, ring = coming up, "Now" = due,
// clock = snoozed, slashed = skipped, warning = missed.
export function StateMark({ state }: { state: ItemState }) {
  const c = "size-[22px] shrink-0";
  switch (state) {
    case "done":
      return <CheckCircleIcon aria-hidden weight="fill" className={`${c} text-ribbon`} />;
    case "due":
      return <span className="text-[0.8125rem] font-semibold text-ribbon">Now</span>;
    case "snoozed":
      return <AlarmIcon aria-hidden className={`${c} text-ribbon`} />;
    case "skipped":
      return <ProhibitIcon aria-hidden className={`${c} text-ink-soft`} />;
    case "missed":
      return <WarningCircleIcon aria-hidden className={`${c} text-warn`} />;
    default:
      return <CircleIcon aria-hidden className={`${c} text-ink-soft`} />;
  }
}

export const STATE_WORD: Record<ItemState, string> = {
  done: "Done",
  due: "Due now",
  upcoming: "Coming up",
  snoozed: "Snoozed",
  skipped: "Skipped",
  missed: "Missed",
};

// The hand-inked check drawn when she taps Done.
export function InkCheck({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 90" className={className} aria-hidden>
      <path
        className="ink-draw"
        style={{ ["--ink-len" as string]: 190 }}
        d="M10 50c9 6 18 15 26 27 3 4 5 4 8 0C62 49 84 24 112 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
