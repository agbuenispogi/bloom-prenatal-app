import { formatInTimeZone } from "date-fns-tz";
import { CLASS_LABEL, classifyReading, KIND_LABEL } from "./classify";
import { mealOfKind, type DiaryDay, type GlucoseTargets, type MealKind } from "./types";

export const CSV_HEADER = ["Date", "Time", "Meal", "Entry", "Food", "Blood sugar (mg/dL)", "Status", "Notes"];
const MEAL: Record<MealKind, string> = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snack" };

const cell = (v: string | number | null) => {
  const s = v === null ? "" : String(v);
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

// The diary as CSV for her OB: oldest day first, meals and readings in time order within each care day.
// A BOM and CRLF line ends so Excel and Numbers open it cleanly. No spreadsheet library needed.
export function diaryCsv(days: DiaryDay[], t: GlucoseTargets, tz: string): string {
  const rows: (string | number | null)[][] = [CSV_HEADER];
  for (const d of [...days].sort((a, b) => (a.careDate < b.careDate ? -1 : 1))) {
    const entries = [
      ...d.meals.filter((m) => m.eatenAt).map((m) => ({ at: m.eatenAt!, row: [MEAL[m.type], "Meal", m.food, null, null, null] })),
      ...d.readings.map((r) => {
        const meal = mealOfKind(r.kind);
        return { at: r.measuredAt, row: [meal ? MEAL[meal] : null, KIND_LABEL[r.kind], null, r.valueMgdl, CLASS_LABEL[classifyReading(r.valueMgdl, r.kind, t)], r.notes] };
      }),
    ].sort((a, b) => a.at.getTime() - b.at.getTime());
    for (const e of entries) rows.push([d.careDate, formatInTimeZone(e.at, tz, "h:mm a"), ...e.row]);
  }
  return "\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}
