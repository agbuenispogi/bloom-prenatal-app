import { InfoIcon } from "@phosphor-icons/react/ssr";
import { Fragment, type ReactNode } from "react";
import type { TimelineRow } from "@/lib/view/home";
import { StateMark, STATE_WORD } from "./marks";
import { Ribbon } from "./ribbon";

// Part of the care day a row belongs to, read from its clock label ("1:42 PM"). The care day runs
// 04:00 to 03:59, so anything after 10 PM or before 4 AM is "Night".
export function partOfDay(timeLabel: string | null): string {
  const m = timeLabel?.match(/^(\d{1,2}):\d{2}\s?([AP]M)$/i);
  if (!m) return "Any time";
  const h = (Number(m[1]) % 12) + (m[2].toUpperCase() === "PM" ? 12 : 0);
  if (h >= 4 && h < 11) return "Morning";
  if (h >= 11 && h < 14) return "Midday";
  if (h >= 14 && h < 18) return "Afternoon";
  if (h >= 18 && h < 22) return "Evening";
  return "Night";
}

function Row({ row, onOpen }: { row: TimelineRow; onOpen?: (row: TimelineRow) => void }) {
  const struck = row.state === "skipped";
  const quiet = row.state === "skipped" || row.state === "missed" || row.state === "done";
  const late = row.lateByMin && row.targetLabel ? `${row.lateByMin} min late (planned ${row.targetLabel})` : null;
  const detail = [row.note, row.state === "done" || row.note === "skipped with breakfast" ? null : STATE_WORD[row.state], late, row.reason ? `“${row.reason}”` : null]
    .filter(Boolean)
    .join(" · ");
  const due = row.state === "due";
  const body = (
    <>
      <span className={`font-mono tnum pt-0.5 text-[0.875rem] leading-tight whitespace-nowrap ${due ? "text-ribbon" : "text-ink-soft"}`}>
        {row.timeLabel ? (
          <>
            {row.estimated ? "~" : ""}
            {row.timeLabel.replace(/\s?[AP]M$/, "")}
            <span className="block text-[0.6875rem] tracking-wide"> {row.timeLabel.slice(-2)}</span>
          </>
        ) : (
          "Any"
        )}
      </span>
      <div className="min-w-0">
        <p className={`text-base leading-snug font-medium ${quiet ? "text-ink-soft" : "text-ink"} ${struck ? "line-through decoration-1" : ""}`}>{row.title}</p>
        {detail ? <p className={`mt-0.5 text-[0.875rem] leading-snug ${row.state === "missed" ? "text-warn" : due ? "text-ribbon" : "text-ink-soft"}`}>{detail}</p> : null}
        {row.warning ? (
          <p className="mt-2 flex gap-2 text-[0.875rem] leading-snug text-ink-soft">
            <InfoIcon aria-hidden className="mt-0.5 size-4 shrink-0 text-ribbon" />
            <span>{row.warning}</span>
          </p>
        ) : null}
      </div>
      <span className="pt-0.5">
        <StateMark state={row.state} />
      </span>
    </>
  );
  const grid = `grid grid-cols-[3.5rem_minmax(0,1fr)_auto] items-start gap-x-3 px-4 py-3.5 ${due ? "bg-accent-soft" : ""}`;
  return (
    <li className="border-t border-rule first:border-t-0">
      {onOpen ? (
        // The whole row is the button: tap to log it, change its time, or put it back.
        <button
          type="button"
          onClick={() => onOpen(row)}
          aria-haspopup="dialog"
          className={`${grid} w-full text-left transition-colors duration-150 active:bg-paper-sunk`}
        >
          {body}
        </button>
      ) : (
        <div className={grid}>{body}</div>
      )}
    </li>
  );
}

export function TodayPage({
  rows,
  ribbonBefore,
  nowLabel,
  children,
  action,
  onOpen,
  progress,
  title = "Today",
}: {
  rows: TimelineRow[];
  ribbonBefore: string | null;
  nowLabel: string | null;
  children?: ReactNode;
  action?: ReactNode;
  onOpen?: (row: TimelineRow) => void;
  progress?: { done: number; total: number };
  title?: string;
}) {
  // Consecutive rows (already in time order) grouped by part of day.
  const groups: { part: string; rows: TimelineRow[] }[] = [];
  for (const row of rows) {
    const part = partOfDay(row.timeLabel);
    const last = groups.at(-1);
    if (last && last.part === part) last.rows.push(row);
    else groups.push({ part, rows: [row] });
  }
  const done = progress ? Math.min(progress.done, progress.total) : 0;
  return (
    <section aria-labelledby="today-heading" className="px-5 sm:px-6">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 id="today-heading" className="font-serif text-xl">
          {title}
        </h2>
        {action}
      </div>
      {progress && progress.total ? (
        <div className="mb-5">
          {/* One segment per item on today's checklist. */}
          <div aria-hidden className="grid gap-1" style={{ gridTemplateColumns: `repeat(${progress.total}, minmax(0, 1fr))` }}>
            {Array.from({ length: progress.total }, (_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-colors duration-300 ${i < done ? "bg-ribbon" : "bg-rule"}`} />
            ))}
          </div>
          <p className="tnum mt-2 text-[0.875rem] text-ink-soft">
            {progress.done >= progress.total ? `All ${progress.total} done today` : `${progress.done} of ${progress.total} done`}
          </p>
        </div>
      ) : null}
      <div className="flex flex-col gap-5">
        {groups.map((g, gi) => (
          <div key={`${g.part}-${gi}`}>
            <h3 className="mb-1.5 text-[0.875rem] font-medium text-ink-soft">{g.part}</h3>
            <ol className="cloth overflow-hidden rounded-[16px]">
              {g.rows.map((row) => (
                <Fragment key={row.key}>
                  {nowLabel && ribbonBefore === row.key ? <Ribbon label={nowLabel} /> : null}
                  <Row row={row} onOpen={onOpen} />
                </Fragment>
              ))}
              {nowLabel && ribbonBefore === null && gi === groups.length - 1 ? <Ribbon label={nowLabel} /> : null}
            </ol>
          </div>
        ))}
        {children ? (
          <div>
            <h3 className="mb-1.5 text-[0.875rem] font-medium text-ink-soft">Any time</h3>
            {children}
          </div>
        ) : null}
      </div>
    </section>
  );
}
