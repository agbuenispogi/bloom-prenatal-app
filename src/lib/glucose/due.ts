import type { CareDate } from "@/lib/engine";
import { afterKind, MAIN_MEALS, type GlucoseKind, type GlucoseTargets, type MainMeal, type MealEntry, type Reading } from "./types";

export type CheckStatus = "upcoming" | "due" | "late";

export interface DueCheck {
  kind: GlucoseKind;
  meal: MainMeal | null; // null for the fasting prompt
  dueAt: Date | null;    // null for the fasting prompt (any time before the first meal)
  status: CheckStatus;
}

// A check is "due" from its time until this long after, then "late".
export const LATE_AFTER_MIN = 30;

// What sugar checks are open on a care day right now: one per eaten main meal with no reading after it,
// and a fasting prompt while the day has no fasting reading and nothing eaten yet.
export function dueChecks(day: { careDate: CareDate }, meals: MealEntry[], readings: Reading[], t: GlucoseTargets, now: Date): DueCheck[] {
  const mine = <T extends { careDate: CareDate }>(xs: T[]) => xs.filter((x) => x.careDate === day.careDate);
  const dayMeals = mine(meals);
  const dayReadings = mine(readings);
  const has = (k: GlucoseKind) => dayReadings.some((r) => r.kind === k);
  const out: DueCheck[] = [];

  if (!has("fasting") && !dayMeals.some((m) => m.eatenAt)) out.push({ kind: "fasting", meal: null, dueAt: null, status: "due" });

  for (const meal of MAIN_MEALS) {
    const m = dayMeals.find((x) => x.type === meal && x.eatenAt);
    if (!m || has(afterKind(meal))) continue;
    const dueAt = new Date(m.eatenAt!.getTime() + t.checkAfterMin * 60_000);
    const status: CheckStatus = now < dueAt ? "upcoming" : now.getTime() < dueAt.getTime() + LATE_AFTER_MIN * 60_000 ? "due" : "late";
    out.push({ kind: afterKind(meal), meal, dueAt, status });
  }
  return out;
}

// The one check the Today row shows: the earliest that is due or late, else the next upcoming one.
export function primaryCheck(checks: DueCheck[]): DueCheck | null {
  const open = checks.filter((c) => c.status !== "upcoming");
  const pick = open.length ? open : checks;
  return pick.reduce<DueCheck | null>((best, c) => (!best || (c.dueAt?.getTime() ?? 0) < (best.dueAt?.getTime() ?? 0) ? c : best), null);
}
