import { formatInTimeZone } from "date-fns-tz";
import type { CareDate } from "@/lib/engine";
import { KIND_LABEL, type GlucoseKind, type MealKind } from "@/lib/glucose";

export const clockLabel = (d: Date, tz: string) => formatInTimeZone(d, tz, "h:mm a");
// "Fri 18 December" for a care date (date-only, so read at UTC noon).
export const dayLong = (d: CareDate) => formatInTimeZone(new Date(`${d}T12:00:00Z`), "UTC", "EEE d MMMM");
export const MEAL_LABEL: Record<MealKind, string> = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snack" };
// "Lunch ran highest": the week line names the meal, or Fasting.
export const checkName = (k: GlucoseKind) => (k === "fasting" ? "Fasting" : k === "other" ? "Other" : KIND_LABEL[k].replace("After ", "").replace(/^./, (c) => c.toUpperCase()));
