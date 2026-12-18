import { careDateOf, type CareDate } from "@/lib/engine";
import type { DiaryDay, MealEntry, Reading } from "./types";

// Puts meals and readings on their care day (04:00 to 03:59), from the time they happened.
// A 01:20 snack belongs to the previous care day.
export function careDayFor(instant: Date, tz: string, dayStart: string): CareDate {
  return careDateOf(instant, tz, dayStart);
}

export function groupDays(
  meals: Omit<MealEntry, "careDate">[],
  readings: Omit<Reading, "careDate">[],
  tz: string,
  dayStart: string,
): DiaryDay[] {
  const days = new Map<CareDate, DiaryDay>();
  const day = (d: CareDate) => days.get(d) ?? days.set(d, { careDate: d, meals: [], readings: [] }).get(d)!;
  for (const m of meals) if (m.eatenAt) day(careDayFor(m.eatenAt, tz, dayStart)).meals.push({ ...m, careDate: careDayFor(m.eatenAt, tz, dayStart) });
  for (const r of readings) {
    const d = careDayFor(r.measuredAt, tz, dayStart);
    day(d).readings.push({ ...r, careDate: d });
  }
  return [...days.values()].sort((a, b) => (a.careDate < b.careDate ? 1 : -1));
}
