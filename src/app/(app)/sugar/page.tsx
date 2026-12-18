import Link from "next/link";
import { SugarLive } from "@/components/sugar/sugar-live";
import type { SugarView } from "@/components/sugar/sugar-page";
import { requireMember } from "@/lib/auth/session";
import { parseHouseholdSettings } from "@/lib/data/settings";
import { loadDiary, todayOf } from "@/lib/data/sugar";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Sugar · Bloom" };

export default async function Sugar({ searchParams }: PageProps<"/sugar">) {
  const { profile, household } = await requireMember();
  const settings = parseHouseholdSettings(household.tz, household.settings);
  if (!settings.sugar.enabled) {
    return (
      <div className="mx-auto w-full max-w-[720px] px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-12 sm:px-6">
        <h1 className="font-serif text-[1.75rem] leading-tight">Sugar</h1>
        <p className="mt-2 text-base text-ink-soft">
          The sugar diary is off.{" "}
          <Link href="/settings/sugar" className="text-ink underline">
            Turn it on in Settings
          </Link>
        </p>
      </div>
    );
  }
  const supabase = await createClient();
  const today = todayOf(household, settings, new Date());
  const days = await loadDiary(supabase, household, settings, null, today);
  const v = (await searchParams).v;
  const view: SugarView = v === "trends" || v === "log" ? v : "week";
  return (
    <SugarLive
      days={days}
      targets={settings.sugar}
      tz={household.tz}
      dayStart={settings.engine.careDayStarts}
      today={today}
      canLog={profile.role === "patient" || settings.caregiverCanLog}
      viewer={profile.role}
      initialView={view}
    />
  );
}
