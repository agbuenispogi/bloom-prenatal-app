import type { CareDate } from "@/lib/engine";
import { classifyReading } from "./classify";
import { afterKind, MAIN_MEALS, type DiaryDay, type GlucoseTargets, type MainMeal, type MealEntry, type MealKind, type Reading, type ReadingClass } from "./types";

export interface WeekCell {
  reading: Reading | null;   // the latest reading of this kind that day
  extra: number;             // more readings of the same kind that day
  cls: ReadingClass | null;
  food: string | null;       // what she ate at that meal (null for fasting)
  mealAt: Date | null;       // when she ate it
}

export interface WeekRow {
  careDate: CareDate;
  label: string; // "Fri 18"
  fasting: WeekCell;
  breakfast: WeekCell;
  lunch: WeekCell;
  dinner: WeekCell;
  snacks: { food: string | null; eatenAt: Date }[];
  other: Reading[];
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function dayLabel(careDate: CareDate): string {
  const d = new Date(`${careDate}T12:00:00Z`);
  return `${DAYS[d.getUTCDay()]} ${d.getUTCDate()}`;
}

const byTime = <T>(get: (x: T) => Date) => (a: T, b: T) => get(a).getTime() - get(b).getTime();

function cell(readings: Reading[], meal: MealEntry | undefined, t: GlucoseTargets): WeekCell {
  const sorted = [...readings].sort(byTime((r) => r.measuredAt));
  const reading = sorted.at(-1) ?? null;
  return {
    reading,
    extra: Math.max(0, sorted.length - 1),
    cls: reading ? classifyReading(reading.valueMgdl, reading.kind, t) : null,
    food: meal?.food ?? null,
    mealAt: meal?.eatenAt ?? null,
  };
}

// One row per care day, newest first: fasting, then breakfast, lunch and dinner, plus snacks with their food.
export function buildWeek(days: DiaryDay[], t: GlucoseTargets): WeekRow[] {
  return [...days]
    .sort((a, b) => (a.careDate < b.careDate ? 1 : -1))
    .map((d) => {
      const mealCell = (m: MainMeal) => cell(d.readings.filter((r) => r.kind === afterKind(m)), d.meals.find((x) => x.type === m), t);
      const [breakfast, lunch, dinner] = MAIN_MEALS.map(mealCell) as [WeekCell, WeekCell, WeekCell];
      return {
        careDate: d.careDate,
        label: dayLabel(d.careDate),
        fasting: cell(d.readings.filter((r) => r.kind === "fasting"), undefined, t),
        breakfast,
        lunch,
        dinner,
        snacks: d.meals
          .filter((m) => m.type === "snack" && m.eatenAt)
          .sort(byTime((m) => m.eatenAt!))
          .map((m) => ({ food: m.food, eatenAt: m.eatenAt! })),
        other: d.readings.filter((r) => r.kind === "other").sort(byTime((r) => r.measuredAt)),
      };
    });
}

// The last reading of a care day, or null if she didn't check that day.
export function lastCheckAt(careDate: CareDate, readings: Reading[]): Date | null {
  return readings.filter((r) => r.careDate === careDate).reduce<Date | null>((m, r) => (!m || r.measuredAt > m ? r.measuredAt : m), null);
}

// What she ate after a day's last check: the food before the next morning's fasting check.
// Empty when the day has no reading, or nothing was eaten after it.
export function foodAfterLastCheck(careDate: CareDate, meals: MealEntry[], readings: Reading[]): { type: MealKind; food: string | null; eatenAt: Date }[] {
  const last = lastCheckAt(careDate, readings);
  if (!last) return [];
  return meals
    .filter((m) => m.careDate === careDate && m.eatenAt && m.eatenAt > last)
    .sort(byTime((m) => m.eatenAt!))
    .map((m) => ({ type: m.type, food: m.food, eatenAt: m.eatenAt! }));
}
