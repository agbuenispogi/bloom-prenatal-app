import type { CareDate } from "@/lib/engine";
import { classifyReading, isAbove } from "./classify";
import { LATE_AFTER_MIN } from "./due";
import { mealBefore } from "./summary";
import { MAIN_MEALS, mealOfKind, type DiaryDay, type GlucoseKind, type GlucoseTargets, type MainMeal, type ReadingClass } from "./types";
import { dayLabel } from "./week";

// Today's "Food and sugar" card: yesterday's checks, then the meals from the last week that ran above
// target and the ones that stayed within it. Fixed rules over her own diary: nothing leaves Bloom.
export interface InsightMeal {
  id: string;
  day: string;     // "Fri 25"
  meal: MainMeal;
  value: number;
  cls: ReadingClass;
  food: string;
  watch: string[]; // the starchy or sweet items in that meal
}

export interface DailyInsight {
  yesterday: { careDate: CareDate; count: number; inRange: number; low: number; highest: { value: number; kind: GlucoseKind; cls: ReadingClass } | null };
  high: InsightMeal[]; // highest first, up to 3
  good: InsightMeal[]; // the lowest one for each main meal
}

const STARCHY_OR_SWEET =
  /\b(rice|onigiri|sushi|bread|toast|bun|pandesal|pasta|spaghetti|noodles?|pancit|laksa|ramen|curry|fries|potato(es)?|cereal|oats?|biscuits?|cookies?|crackers?|chips|cakes?|puffs?|donuts?|jam|honey|sugar|syrup|sweet|chocolate|twix|candy|ice cream|leche flan|polvoron|mochi|condensed?|juice|lemon tea|iced? tea|milk tea|soda|coke|pepsi|sprite)\b/i;
const NO_SUGAR = /\b(zero|no sugar|low sugar|sugar[- ]free|unsweetened|diet)\b/i;

// "brown rice, ice lemon tea, broccoli" -> ["brown rice", "ice lemon tea"]. Commas inside brackets don't
// split. Anmum is never listed: it is part of her plan, so changing it is for her OB to say.
export function watchItems(food: string): string[] {
  return food
    .split(/,(?![^(]*\))/)
    .map((x) => x.replace(/\s*(\band\b|&|\+)?\s*\banmum( materna)?\b\s*(\band\b|&|\+)?\s*/i, " ").trim())
    .filter((x) => STARCHY_OR_SWEET.test(x) && !NO_SUGAR.test(x));
}

// `days`: finished care days, any order. Null when there is no reading in them.
export function dailyInsight(days: DiaryDay[], yesterday: CareDate, t: GlucoseTargets): DailyInsight | null {
  if (!days.some((d) => d.readings.length)) return null;
  const mine = (days.find((d) => d.careDate === yesterday)?.readings ?? []).map((r) => ({ value: r.valueMgdl, kind: r.kind, cls: classifyReading(r.valueMgdl, r.kind, t) }));
  const top = mine.filter((r) => isAbove(r.cls)).sort((a, b) => b.value - a.value)[0] ?? null;

  const high: InsightMeal[] = [];
  const good: InsightMeal[] = [];
  for (const d of days) {
    for (const r of d.readings) {
      const type = mealOfKind(r.kind);
      const meal = type ? mealBefore(r, d.meals) : null;
      if (!type || meal?.type !== type || !meal.eatenAt || !meal.food) continue;
      const cls = classifyReading(r.valueMgdl, r.kind, t);
      const row = { id: r.id, day: dayLabel(d.careDate), meal: type, value: r.valueMgdl, cls, food: meal.food, watch: watchItems(meal.food) };
      if (isAbove(cls)) high.push(row);
      // A check taken long after the meal reads lower, so it says little about the food.
      else if (cls === "in_range" && r.measuredAt.getTime() - meal.eatenAt.getTime() <= (t.checkAfterMin + LATE_AFTER_MIN) * 60_000) good.push(row);
    }
  }
  const lowest = (m: MainMeal) => good.filter((x) => x.meal === m).sort((a, b) => a.value - b.value)[0];
  return {
    yesterday: { careDate: yesterday, count: mine.length, inRange: mine.filter((r) => r.cls === "in_range").length, low: mine.filter((r) => r.cls === "low").length, highest: top },
    high: high.sort((a, b) => b.value - a.value).slice(0, 3),
    good: MAIN_MEALS.map(lowest).filter((x) => x !== undefined),
  };
}
