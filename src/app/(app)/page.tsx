import { HomeLive } from "@/components/day/home-live";
import { requireMember } from "@/lib/auth/session";
import { loadDay } from "@/lib/data/day";
import { loadInsight, loadRecentFoods } from "@/lib/data/sugar";
import { createClient } from "@/lib/supabase/server";
import { fetchSnowflakeFeed, safeLink } from "@/lib/snowflake/feed";

export default async function Home() {
  const { profile, household } = await requireMember();
  const supabase = await createClient();
  const [day, feed, recentFoods] = await Promise.all([loadDay(supabase, household, profile, new Date()), fetchSnowflakeFeed(), loadRecentFoods(supabase, household.id)]);
  const latest = feed?.latest;
  const opts = {
    // Bloom's own due date wins; otherwise borrow Baby Snowflake's so both show the same week.
    dueDate: day.settings.dueDate ?? feed?.dueDate ?? null,
    role: profile.role,
    canLog: day.canLog,
    snowflake: latest ? { title: latest.title, week: latest.week, date: latest.date, href: safeLink(latest.url) } : null,
  };
  // The screen builds its view from the day itself, so a tap can update it before the server answers.
  const s = day.settings.sugar;
  const insight = s.enabled ? await loadInsight(supabase, household, day.settings, day.diary.careDate) : null;
  const sugar = s.enabled ? { targets: s, diary: day.diary, recentFoods, dayStart: day.settings.engine.careDayStarts, insight } : null;
  return <HomeLive input={day.input} opts={opts} tz={household.tz} sugar={sugar} />;
}
