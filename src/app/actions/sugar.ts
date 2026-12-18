"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { careDateOf, careDayBounds, wallTime } from "@/lib/engine";
import { requireMember } from "@/lib/auth/session";
import { parseHouseholdSettings } from "@/lib/data/settings";
import { mealOfKind, type GlucoseKind } from "@/lib/glucose";
import { replanQuietly } from "@/lib/reminders/runtime";
import { createClient } from "@/lib/supabase/server";

// Saving, correcting and removing blood sugar readings. The screen shows the change at once; these save it,
// then re-plan reminders after the response (a reading withdraws its pending sugar check).

export type SugarResult = { ok: true } | { ok: false; error: string };

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const kind = z.enum(["fasting", "after_breakfast", "after_lunch", "after_dinner", "other"]);
const notes = z.string().trim().max(300).optional();
const logSchema = z.object({ id: z.string().uuid(), kind, value: z.number().int().min(20).max(600), time: hhmm.optional(), notes });
const editSchema = logSchema.extend({ careDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/) });

export type LogReadingInput = z.infer<typeof logSchema>;
export type EditReadingInput = z.infer<typeof editSchema>;

const SAVE_FAILED = "That didn't save. Check your connection and try again.";

async function context() {
  const { profile, household } = await requireMember();
  const settings = parseHouseholdSettings(household.tz, household.settings);
  const canLog = profile.role === "patient" || settings.caregiverCanLog;
  return { profile, household, settings, canLog, supabase: await createClient() };
}
type Ctx = Awaited<ReturnType<typeof context>>;

function done(householdId: string): SugarResult {
  after(() => replanQuietly(householdId));
  revalidatePath("/");
  revalidatePath("/sugar");
  revalidatePath("/history", "layout");
  return { ok: true };
}

function failed(what: string, e: unknown): SugarResult {
  console.error(`${what} failed`, e);
  const code = e && typeof e === "object" && "code" in e && e.code ? ` (${String(e.code)})` : "";
  return { ok: false, error: `${SAVE_FAILED}${code}` };
}

// "HH:mm" inside a care day → instant; never in the future (a minute of slack for clocks).
function instantIn(ctx: Ctx, careDate: string, time: string | undefined, now: Date): Date | null {
  if (!time) return now;
  const start = ctx.settings.engine.careDayStarts;
  const at = wallTime(careDate, time, ctx.household.tz, start);
  const bounds = careDayBounds(careDate, ctx.household.tz, start);
  if (at < bounds.start || at.getTime() > now.getTime() + 60_000) return null;
  return at;
}

async function careDayId(ctx: Ctx, date: string) {
  const { data, error } = await ctx.supabase
    .from("care_days")
    .upsert({ household_id: ctx.household.id, date }, { onConflict: "household_id,date" })
    .select("id")
    .single();
  if (error) throw error;
  return data.id;
}

// An after-meal reading is linked to that day's meal, when she logged it as eaten.
async function mealLink(ctx: Ctx, dayId: string, k: GlucoseKind): Promise<string | null> {
  const meal = mealOfKind(k);
  if (!meal) return null;
  const { data } = await ctx.supabase.from("meal_logs").select("id").eq("care_day_id", dayId).eq("type", meal).not("eaten_at", "is", null).maybeSingle();
  return data?.id ?? null;
}

export async function logReading(raw: LogReadingInput): Promise<SugarResult> {
  const parsed = logSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Enter a number between 20 and 600." };
  const ctx = await context();
  if (!ctx.canLog) return { ok: false, error: "Only she can log right now. She can allow you in Settings." };
  const now = new Date();
  const today = careDateOf(now, ctx.household.tz, ctx.settings.engine.careDayStarts);
  const at = instantIn(ctx, today, parsed.data.time, now);
  if (!at) return { ok: false, error: "Pick a time earlier today, not in the future." };
  try {
    const dayId = await careDayId(ctx, today);
    const { error } = await ctx.supabase.from("glucose_readings").insert({
      id: parsed.data.id,
      household_id: ctx.household.id,
      care_day_id: dayId,
      kind: parsed.data.kind,
      meal_log_id: await mealLink(ctx, dayId, parsed.data.kind),
      value_mgdl: parsed.data.value,
      measured_at: at.toISOString(),
      notes: parsed.data.notes || null,
      logged_by: ctx.profile.id,
    });
    if (error) throw error;
  } catch (e) {
    return failed("log reading", e);
  }
  return done(ctx.household.id);
}

export async function editReading(raw: EditReadingInput): Promise<SugarResult> {
  const parsed = editSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Enter a number between 20 and 600." };
  const ctx = await context();
  if (!ctx.canLog) return { ok: false, error: "Only she can change readings right now." };
  const at = instantIn(ctx, parsed.data.careDate, parsed.data.time, new Date());
  if (!at) return { ok: false, error: "Pick a time on that day, not in the future." };
  try {
    const dayId = await careDayId(ctx, parsed.data.careDate);
    const { error } = await ctx.supabase
      .from("glucose_readings")
      .update({
        kind: parsed.data.kind,
        value_mgdl: parsed.data.value,
        measured_at: at.toISOString(),
        notes: parsed.data.notes || null,
        meal_log_id: await mealLink(ctx, dayId, parsed.data.kind),
      })
      .eq("id", parsed.data.id)
      .eq("household_id", ctx.household.id);
    if (error) throw error;
  } catch (e) {
    return failed("edit reading", e);
  }
  return done(ctx.household.id);
}

export async function deleteReading(id: string): Promise<SugarResult> {
  if (!z.string().uuid().safeParse(id).success) return { ok: false, error: SAVE_FAILED };
  const ctx = await context();
  if (!ctx.canLog) return { ok: false, error: "Only she can change readings right now." };
  const { error } = await ctx.supabase.from("glucose_readings").delete().eq("id", id).eq("household_id", ctx.household.id);
  if (error) return failed("delete reading", error);
  return done(ctx.household.id);
}
