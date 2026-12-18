import { requireMember } from "@/lib/auth/session";
import { parseHouseholdSettings } from "@/lib/data/settings";
import { loadDiary, todayOf } from "@/lib/data/sugar";
import { diaryCsv } from "@/lib/glucose";
import { createClient } from "@/lib/supabase/server";

// The whole blood sugar diary as a CSV download (household members only, through RLS).
export async function GET() {
  const { household } = await requireMember();
  const settings = parseHouseholdSettings(household.tz, household.settings);
  const today = todayOf(household, settings, new Date());
  const days = await loadDiary(await createClient(), household, settings, null, today);
  return new Response(diaryCsv(days, settings.sugar, household.tz), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="bloom-sugar-diary-${today}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
