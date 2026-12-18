// Synthetic blood sugar diary for /dev/sugar and /dev/home?s=sugar-due (development only).
// 17-18 December are her real paper diary; 12-16 December are made up so the week has shape.
import { fromZonedTime } from "date-fns-tz";
import { groupDays, type DiaryDay, type GlucoseKind, type GlucoseTargets, type MealKind } from "@/lib/glucose";

const TZ = "Asia/Manila";
const at = (local: string) => fromZonedTime(local.replace(" ", "T") + ":00", TZ);
export const DEMO_TARGETS: GlucoseTargets = { fastingMax: 95, postMealMax: 140, aboveBand: 20, lowAlert: 60, checkAfterMin: 60 };
export const DEMO_TODAY = "2026-12-18";

type M = [string, MealKind, string];
type R = [string, GlucoseKind, number, string?];

const REAL_MEALS: M[] = [
  ["2026-12-17 06:30", "breakfast", "Longganisa, boiled egg, white rice, water"],
  ["2026-12-17 13:56", "lunch", "Chicken, rice, fries, BamYan, water"],
  ["2026-12-17 19:55", "dinner", "Fried bangus, white rice, water"],
  ["2026-12-18 01:20", "snack", "Lemon Puff biscuit (2 pcs), water"],
  ["2026-12-18 08:15", "breakfast", "Lemon Puff biscuit (2 pcs), Anmum Materna"],
  ["2026-12-18 12:31", "lunch", "Rice, sinigang (pork, broth, okra, kangkong), strawberries (3 pcs), water"],
];
const REAL_READINGS: R[] = [
  ["2026-12-17 14:56", "after_lunch", 205],
  ["2026-12-17 20:55", "after_dinner", 128],
  ["2026-12-18 08:05", "fasting", 77],
  ["2026-12-18 09:15", "after_breakfast", 146],
];

// A made-up earlier week: [date, fasting, after breakfast, after lunch, after dinner] (null = not checked).
function made(rows: [string, number | null, number | null, number | null, number | null][]): { meals: M[]; readings: R[] } {
  const meals: M[] = [];
  const readings: R[] = [];
  const food = { breakfast: "Pandesal, scrambled egg, milk", lunch: "Rice, chicken adobo, water", dinner: "Rice, fish tinola, water" };
  for (const [d, f, b, l, dn] of rows) {
    if (f !== null) readings.push([`${d} 07:05`, "fasting", f]);
    meals.push([`${d} 07:30`, "breakfast", food.breakfast], [`${d} 12:20`, "lunch", food.lunch], [`${d} 19:00`, "dinner", food.dinner]);
    if (b !== null) readings.push([`${d} 08:30`, "after_breakfast", b]);
    if (l !== null) readings.push([`${d} 13:20`, "after_lunch", l]);
    if (dn !== null) readings.push([`${d} 20:00`, "after_dinner", dn]);
  }
  return { meals, readings };
}

const EARLIER = made([
  ["2026-12-12", 84, 132, 151, 124],
  ["2026-12-13", 88, 128, 163, 135],
  ["2026-12-14", 91, 139, 158, 119],
  ["2026-12-15", 79, null, 171, 131],
  ["2026-12-16", 98, 120, 149, 140],
]);
const CALM = made([
  ["2026-12-12", 82, 121, 132, 118],
  ["2026-12-13", 86, 118, 136, 124],
  ["2026-12-14", 80, 126, 129, 115],
  ["2026-12-15", 84, 119, 138, 121],
  ["2026-12-16", 88, 124, 131, 127],
  ["2026-12-17", 81, 117, 134, 120],
  ["2026-12-18", 83, 122, null, null],
]);

let n = 0;
const uid = () => `00000000-0000-4000-9000-${String(++n).padStart(12, "0")}`;
function diary(meals: M[], readings: R[]): DiaryDay[] {
  n = 0;
  return groupDays(
    meals.map(([t, type, food]) => ({ id: uid(), type, eatenAt: at(t), food })),
    readings.map(([t, kind, valueMgdl, notes]) => ({ id: uid(), kind, valueMgdl, measuredAt: at(t), mealLogId: null, notes: notes ?? null })),
    TZ,
    "04:00",
  );
}

export const SUGAR_SCENARIOS = {
  empty: { label: "No readings yet", now: at("2026-12-18 07:30"), days: () => diary([], []) },
  due: { label: "After-lunch check due", now: at("2026-12-18 13:40"), days: () => diary([...EARLIER.meals, ...REAL_MEALS], [...EARLIER.readings, ...REAL_READINGS]) },
  week: {
    label: "A full week",
    now: at("2026-12-18 21:30"),
    days: () => diary([...EARLIER.meals, ...REAL_MEALS, ["2026-12-18 19:40", "dinner", "Rice, chicken tinola, water"]], [...EARLIER.readings, ...REAL_READINGS, ["2026-12-18 13:35", "after_lunch", 158, "Walked after"]]),
  },
  // Exactly what scripts/import-sugar-diary.sql puts in, to check Week and Trends against the paper diary.
  diary: { label: "Her paper diary only", now: at("2026-12-18 13:00"), days: () => diary(REAL_MEALS, REAL_READINGS) },
  calm: { label: "A calm week", now: at("2026-12-18 13:00"), days: () => diary(CALM.meals.filter((m) => m[0] < "2026-12-18 12:00"), CALM.readings) },
} as const;
export type SugarScenario = keyof typeof SUGAR_SCENARIOS;
export const DEMO_TZ = TZ;
