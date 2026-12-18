import type { GlucoseKind, GlucoseTargets, ReadingClass } from "./types";

export function targetFor(kind: GlucoseKind, t: GlucoseTargets): number {
  return kind === "fasting" ? t.fastingMax : t.postMealMax;
}

// Fasting uses fasting_max; every other kind uses post_meal_max. Classes are computed when shown,
// never stored, so changing a target re-classifies old readings.
export function classifyReading(value: number, kind: GlucoseKind, t: GlucoseTargets): ReadingClass {
  if (value < t.lowAlert) return "low";
  const max = targetFor(kind, t);
  if (value <= max) return "in_range";
  if (value <= max + t.aboveBand) return "a_little_above";
  return "above";
}

export const isAbove = (c: ReadingClass) => c === "a_little_above" || c === "above";

// Plain words for each class (shown next to the mark, so status never depends on colour).
export const CLASS_LABEL: Record<ReadingClass, string> = {
  low: "Below your low alert",
  in_range: "Within your target",
  a_little_above: "A little above your target",
  above: "Above your target",
};

export const KIND_LABEL: Record<GlucoseKind, string> = {
  fasting: "Fasting",
  after_breakfast: "After breakfast",
  after_lunch: "After lunch",
  after_dinner: "After dinner",
  other: "Other",
};
