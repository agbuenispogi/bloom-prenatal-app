"use client";

import { classifyReading, KIND_LABEL, type GlucoseTargets, type Reading } from "@/lib/glucose";
import { clockLabel, dayLong } from "./format";
import { statusWord } from "./sugar-mark";

const W = 340;
const H = 188;
const PAD = { l: 8, r: 34, t: 12, b: 26 };

// Readings over time: a deep-rose line, the target as a dashed line, the range from the low alert up to the
// target as a sunk band. Every point can be focused and read out. Hand-built SVG, no chart library.
export function SugarChart({ readings, target, targets, tz, label }: { readings: Reading[]; target: number; targets: GlucoseTargets; tz: string; label: string }) {
  const pts = [...readings].sort((a, b) => a.measuredAt.getTime() - b.measuredAt.getTime());
  if (!pts.length) return null;
  const values = pts.map((r) => r.valueMgdl);
  const lo = Math.max(0, Math.min(targets.lowAlert, ...values) - 15);
  const hi = Math.max(target + 30, ...values) + 15;
  const t0 = pts[0]!.measuredAt.getTime();
  const t1 = pts.at(-1)!.measuredAt.getTime();
  const x = (t: number) => (t1 === t0 ? (PAD.l + W - PAD.r) / 2 : PAD.l + ((t - t0) / (t1 - t0)) * (W - PAD.l - PAD.r));
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const line = pts.map((r) => `${x(r.measuredAt.getTime()).toFixed(1)},${y(r.valueMgdl).toFixed(1)}`).join(" ");
  const bandTop = y(target);
  const bandBottom = y(Math.max(lo, targets.lowAlert));

  return (
    <figure className="m-0">
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="group" aria-label={`${label}: ${pts.length} readings over time. Target at or below ${target} mg/dL.`}>
        <rect x={PAD.l} y={bandTop} width={W - PAD.l - PAD.r} height={Math.max(0, bandBottom - bandTop)} fill="var(--paper-sunk)" stroke="var(--rule)" strokeWidth="1" rx="4" />
        <line x1={PAD.l} x2={W - PAD.r} y1={bandTop} y2={bandTop} stroke="var(--ink-soft)" strokeWidth="1" strokeDasharray="4 4" />
        <text x={W - PAD.r + 6} y={bandTop + 4} fontSize="11" fill="var(--ink-soft)" className="font-mono">
          {target}
        </text>
        {targets.lowAlert > lo ? (
          <text x={W - PAD.r + 6} y={bandBottom + 4} fontSize="11" fill="var(--ink-soft)" className="font-mono">
            {targets.lowAlert}
          </text>
        ) : null}
        {pts.length > 1 ? <polyline points={line} fill="none" stroke="var(--ribbon)" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" /> : null}
        {pts.map((r) => {
          const cls = classifyReading(r.valueMgdl, r.kind, targets);
          const cx = x(r.measuredAt.getTime());
          const cy = y(r.valueMgdl);
          const spoken = `${dayLong(r.careDate)}, ${clockLabel(r.measuredAt, tz)}, ${KIND_LABEL[r.kind].toLowerCase()}: ${r.valueMgdl} mg/dL, ${statusWord(cls).toLowerCase()}`;
          return (
            <g key={r.id} tabIndex={0} role="img" aria-label={spoken} className="outline-none [&:focus-visible>circle:last-child]:stroke-ink">
              <circle cx={cx} cy={cy} r="12" fill="transparent" />
              {/* Over target: a hollow ring, so the status reads without colour. */}
              <circle cx={cx} cy={cy} r="4.5" fill={cls === "in_range" ? "var(--ribbon)" : "var(--card)"} stroke="var(--ribbon)" strokeWidth="2" />
            </g>
          );
        })}
        <text x={PAD.l} y={H - 6} fontSize="11" fill="var(--ink-soft)">
          {dayLong(pts[0]!.careDate).split(" ").slice(0, 2).join(" ")}
        </text>
        {pts.length > 1 && pts.at(-1)!.careDate !== pts[0]!.careDate ? (
          <text x={W - PAD.r} y={H - 6} fontSize="11" fill="var(--ink-soft)" textAnchor="end">
            {dayLong(pts.at(-1)!.careDate).split(" ").slice(0, 2).join(" ")}
          </text>
        ) : null}
      </svg>
      <figcaption className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[0.8125rem] text-ink-soft">
        <span className="flex items-center gap-1.5">
          <svg aria-hidden viewBox="0 0 10 10" className="size-2.5"><circle cx="5" cy="5" r="4" fill="var(--ribbon)" /></svg>
          Within target
        </span>
        <span className="flex items-center gap-1.5">
          <svg aria-hidden viewBox="0 0 10 10" className="size-2.5"><circle cx="5" cy="5" r="3.5" fill="none" stroke="var(--ribbon)" strokeWidth="1.5" /></svg>
          Over target or low
        </span>
        <span className="flex items-center gap-1.5">
          <svg aria-hidden viewBox="0 0 16 4" className="h-1 w-4"><line x1="0" x2="16" y1="2" y2="2" stroke="var(--ink-soft)" strokeDasharray="3 3" /></svg>
          Target
        </span>
      </figcaption>
    </figure>
  );
}
