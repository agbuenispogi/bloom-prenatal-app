import type { CareDate } from "@/lib/engine";

// Blood sugar diary types. Pure data: no I/O, and every time-dependent function takes `now`.
export type GlucoseKind = "fasting" | "after_breakfast" | "after_lunch" | "after_dinner" | "other";
export type MainMeal = "breakfast" | "lunch" | "dinner";
export type MealKind = MainMeal | "snack";
export type ReadingClass = "low" | "in_range" | "a_little_above" | "above";

export const KINDS: GlucoseKind[] = ["fasting", "after_breakfast", "after_lunch", "after_dinner", "other"];
export const MAIN_MEALS: MainMeal[] = ["breakfast", "lunch", "dinner"];

// Targets from her OB, in mg/dL. `aboveBand` is how far over the target still counts as "a little above".
export interface GlucoseTargets {
  fastingMax: number;
  postMealMax: number;
  aboveBand: number;
  lowAlert: number;
  checkAfterMin: number;
}

export interface Reading {
  id: string;
  careDate: CareDate;
  kind: GlucoseKind;
  valueMgdl: number;
  measuredAt: Date;
  mealLogId: string | null;
  notes: string | null;
}

export interface MealEntry {
  id: string;
  careDate: CareDate;
  type: MealKind;
  eatenAt: Date | null;
  food: string | null;
}

export interface DiaryDay {
  careDate: CareDate;
  meals: MealEntry[];
  readings: Reading[];
}

export const afterKind = (meal: MainMeal): GlucoseKind => `after_${meal}` as GlucoseKind;
export const mealOfKind = (kind: GlucoseKind): MainMeal | null =>
  kind === "after_breakfast" ? "breakfast" : kind === "after_lunch" ? "lunch" : kind === "after_dinner" ? "dinner" : null;
