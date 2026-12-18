import { AppFrame } from "@/components/shell/app-frame";
import { SwBridge } from "@/components/shell/sw-bridge";
import { getMember } from "@/lib/auth/session";
import { parseHouseholdSettings } from "@/lib/data/settings";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  // The Sugar tab shows only while the blood sugar diary is on (same cached query the page uses).
  const member = await getMember();
  const sugar = member ? parseHouseholdSettings(member.household.tz, member.household.settings).sugar.enabled : false;
  return (
    <>
      <AppFrame sugar={sugar}>{children}</AppFrame>
      <SwBridge />
    </>
  );
}
