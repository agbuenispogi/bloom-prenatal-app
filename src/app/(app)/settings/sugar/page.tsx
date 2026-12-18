import { SettingsPage } from "@/components/settings/settings-page";
import { SugarForm } from "@/components/settings/sugar-form";
import { requireMember } from "@/lib/auth/session";
import { parseHouseholdSettings } from "@/lib/data/settings";
import { saveSugarSettings } from "../actions";

export const metadata = { title: "Sugar targets · Bloom" };

export default async function SugarSettings() {
  const { household, profile } = await requireMember();
  const s = parseHouseholdSettings(household.tz, household.settings);
  return (
    <SettingsPage title="Sugar targets" intro="For the blood sugar and food diary.">
      <SugarForm targets={s.sugar} save={saveSugarSettings} viewer={profile.role} />
    </SettingsPage>
  );
}
