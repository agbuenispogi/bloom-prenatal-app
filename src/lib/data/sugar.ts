import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { addDays, careDateOf, type CareDate } from "@/lib/engine";
import type { Household } from "@/lib/auth/session";
import { dailyInsight, type DailyInsight, type DiaryDay, type GlucoseKind, type MealEntry, type MealKind, type Reading } from "@/lib/glucose";
import type { Database } from "@/lib/supabase/database.types";
import type { HouseholdSettings } from "./settings";

type Client = SupabaseClient<Database, "bloom">;

// Up to `limit` different foods she typed most recently, newest first, for one-tap chips in the meal sheet.
export async function loadRecentFoods(supabase: Client, householdId: string, limit = 6): Promise<string[]> {
  const { data, error } = await supabase
    .from("meal_logs")
    .select("food, eaten_at")
    .eq("household_id", householdId)
    .not("food", "is", null)
    .order("eaten_at", { ascending: false, nullsFirst: false })
    .limit(40);
  if (error) {
    console.error("recent foods unavailable", error);
    return [];
  }
  const seen = new Map<string, string>();
  for (const r of data) {
    const food = r.food!.trim();
    const k = food.toLowerCase();
    if (food && !seen.has(k)) seen.set(k, food);
    if (seen.size >= limit) break;
  }
  return [...seen.values()];
}

// The diary between two care dates (inclusive), newest day first; every care day in the range is present.
// `from` null means everything she has logged.
export async function loadDiary(supabase: Client, household: Household, settings: HouseholdSettings, from: CareDate | null, to: CareDate): Promise<DiaryDay[]> {
  const meals = supabase.from("meal_logs").select("id, type, eaten_at, food, care_days!inner(date)").eq("household_id", household.id).not("eaten_at", "is", null).lte("care_days.date", to);
  const readings = supabase.from("glucose_readings").select("*, care_days!inner(date)").eq("household_id", household.id).lte("care_days.date", to);
  const [m, r] = await Promise.all([from ? meals.gte("care_days.date", from) : meals, from ? readings.gte("care_days.date", from) : readings]);
  if (m.error) throw m.error;
  if (r.error) throw r.error;

  const dateOf = (row: { care_days: unknown }) => (row.care_days as { date: string }).date;
  const days = new Map<CareDate, DiaryDay>();
  const day = (d: CareDate) => days.get(d) ?? days.set(d, { careDate: d, meals: [], readings: [] }).get(d)!;
  const first = from ?? [...m.data.map(dateOf), ...r.data.map(dateOf)].sort()[0] ?? to;
  for (let d = to; d >= first; d = addDays(d, -1)) day(d);
  for (const row of m.data) {
    const meal: MealEntry = { id: row.id, careDate: dateOf(row), type: row.type as MealKind, eatenAt: new Date(row.eaten_at!), food: row.food };
    day(meal.careDate).meals.push(meal);
  }
  for (const row of r.data) {
    const reading: Reading = {
      id: row.id,
      careDate: dateOf(row),
      kind: row.kind as GlucoseKind,
      valueMgdl: row.value_mgdl,
      measuredAt: new Date(row.measured_at),
      mealLogId: row.meal_log_id,
      notes: row.notes,
    };
    day(reading.careDate).readings.push(reading);
  }
  return [...days.values()].sort((a, b) => (a.careDate < b.careDate ? 1 : -1));
}

export const todayOf = (household: Household, settings: HouseholdSettings, now: Date) => careDateOf(now, household.tz, settings.engine.careDayStarts);

// The daily summary on Today: the 7 finished care days before `today`. Extra, so a failure hides the card
// and never breaks Today.
export async function loadInsight(supabase: Client, household: Household, settings: HouseholdSettings, today: CareDate): Promise<DailyInsight | null> {
  const yesterday = addDays(today, -1);
  try {
    return dailyInsight(await loadDiary(supabase, household, settings, addDays(today, -7), yesterday), yesterday, settings.sugar);
  } catch (e) {
    console.error("daily sugar summary unavailable", e);
    return null;
  }
}
