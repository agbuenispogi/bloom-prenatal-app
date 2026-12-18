import type { CareDate } from "@/lib/engine";
import { classifyReading, isAbove, targetFor } from "./classify";
import { KINDS, mealOfKind, type GlucoseKind, type GlucoseTargets, type MealEntry, type Reading, type ReadingClass } from "./types";

export interface KindStats {
  kind: GlucoseKind;
  target: number;
  count: number;
  average: number | null; // rounded mg/dL
  lowest: number | null;
  highest: number | null;
  above: number;          // readings over the target (a little above or above)
  abovePct: number;       // 0-100, rounded
}

export interface AboveEntry {
  reading: Reading;
  cls: ReadingClass;
  meal: MealEntry | null; // what she ate before it, when we can tell
}

export interface SugarSummary {
  kinds: KindStats[];
  highestKind: GlucoseKind | null; // the check (fasting or after a meal) with the highest average
  aboveTarget: AboveEntry[];       // highest first
  days: number;                    // care days with at least one reading
}

// The meal eaten before a reading: the linked meal, else that day's matching main meal, else the latest
// meal eaten earlier the same care day.
export function mealBefore(r: Reading, meals: MealEntry[]): MealEntry | null {
  if (r.mealLogId) {
    const linked = meals.find((m) => m.id === r.mealLogId);
    if (linked) return linked;
  }
  const same = meals.filter((m) => m.careDate === r.careDate && m.eatenAt && m.eatenAt <= r.measuredAt);
  const meal = mealOfKind(r.kind);
  if (meal) {
    const match = same.find((m) => m.type === meal);
    if (match) return match;
  }
  if (r.kind === "fasting") return null;
  return same.sort((a, b) => b.eatenAt!.getTime() - a.eatenAt!.getTime())[0] ?? null;
}

export function summarize(readings: Reading[], meals: MealEntry[], t: GlucoseTargets, range: { from: CareDate; to: CareDate }): SugarSummary {
  const inRange = readings.filter((r) => r.careDate >= range.from && r.careDate <= range.to);
  const kinds: KindStats[] = KINDS.map((kind) => {
    const values = inRange.filter((r) => r.kind === kind).map((r) => r.valueMgdl);
    const above = inRange.filter((r) => r.kind === kind && isAbove(classifyReading(r.valueMgdl, kind, t))).length;
    return {
      kind,
      target: targetFor(kind, t),
      count: values.length,
      average: values.length ? Math.round(values.reduce((a, b) => a + b, 0) / values.length) : null,
      lowest: values.length ? Math.min(...values) : null,
      highest: values.length ? Math.max(...values) : null,
      above,
      abovePct: values.length ? Math.round((100 * above) / values.length) : 0,
    };
  });
  const ranked = kinds.filter((k) => k.kind !== "other" && k.average !== null).sort((a, b) => b.average! - a.average!);
  const aboveTarget = inRange
    .map((reading) => ({ reading, cls: classifyReading(reading.valueMgdl, reading.kind, t) }))
    .filter((x) => isAbove(x.cls))
    .sort((a, b) => b.reading.valueMgdl - a.reading.valueMgdl)
    .map((x) => ({ ...x, meal: mealBefore(x.reading, meals) }));
  return { kinds, highestKind: ranked[0]?.kind ?? null, aboveTarget, days: new Set(inRange.map((r) => r.careDate)).size };
}

// One line for the 9 AM summary about yesterday's readings. Facts only, no advice.
export function sugarDayLine(readings: Reading[], t: GlucoseTargets): string {
  if (!readings.length) return "Blood sugar: no readings logged.";
  const classed = readings.map((r) => ({ r, cls: classifyReading(r.valueMgdl, r.kind, t) }));
  const over = classed.filter((x) => isAbove(x.cls));
  const low = classed.filter((x) => x.cls === "low").length;
  const parts = [`${readings.length} ${readings.length === 1 ? "reading" : "readings"}`];
  parts.push(over.length ? `${over.length} over target` : "all within target");
  if (low) parts[1] = over.length ? `${parts[1]}, ${low} below the low alert` : `${low} below the low alert`;
  if (over.length) {
    const top = over.reduce((a, b) => (b.r.valueMgdl > a.r.valueMgdl ? b : a)).r;
    const phrase = top.kind === "other" ? "" : ` ${top.kind.replace("_", " ")}`;
    parts.push(`highest ${top.valueMgdl}${phrase}`);
  }
  return `Blood sugar: ${parts.join(", ")}.`;
}
