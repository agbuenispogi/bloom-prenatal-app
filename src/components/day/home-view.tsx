"use client";

import { formatInTimeZone } from "date-fns-tz";
import { SnowflakeIcon } from "@phosphor-icons/react/ssr";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { LogReadingSheet, type ReadingSheetHandle } from "@/components/sugar/log-reading-sheet";
import { DailyInsightCard } from "@/components/sugar/daily-insight";
import { SugarRow } from "@/components/sugar/sugar-row";
import { useSugar, type SugarSave } from "@/components/sugar/use-sugar";
import type { DailyInsight, DiaryDay, GlucoseTargets, Reading } from "@/lib/glucose";
import type { DayAction, DayActionResult, HomeView as View, NextUpView, TimelineRow } from "@/lib/view/home";
import { AlarmPrompt } from "./alarm-prompt";
import { ItemSheet } from "./item-sheet";
import { LogMealSheet } from "./log-meal-sheet";
import { INK_MS, NextUpCard } from "./next-up-card";
import { ServingsStrip } from "./servings-strip";
import { TodayPage, type TodayReading } from "./today-page";
import { kindPhrase } from "@/components/sugar/sugar-mark";
import { CLASS_LABEL, classifyReading } from "@/lib/glucose";
import { UndoToast } from "./undo-toast";
import type { Toast } from "./use-day";

// The blood sugar diary on Today (present only when it is switched on).
export type SugarHome = { targets: GlucoseTargets; diary: DiaryDay; recentFoods: string[]; dayStart: string; insight: DailyInsight | null; save: SugarSave };
const NO_READINGS: Reading[] = [];
const NO_SAVE: SugarSave = { log: async () => ({ ok: true }), edit: async () => ({ ok: true }), remove: async () => ({ ok: true }) };

export function HomeView({
  view,
  tz,
  run,
  toast = null,
  onUndo = () => {},
  onDismiss = () => {},
  calendarHref,
  alarmNow = false,
  sugar = null,
}: {
  view: View;
  tz: string;
  run: (a: DayAction) => Promise<DayActionResult>;
  toast?: Toast | null;
  onUndo?: () => void;
  onDismiss?: () => void;
  calendarHref?: string;
  alarmNow?: boolean;
  sugar?: SugarHome | null;
}) {
  const sugarState = useSugar(sugar?.diary.readings ?? NO_READINGS, sugar?.save ?? NO_SAVE);
  const readingSheet = useRef<ReadingSheetHandle>(null);
  // One toast at a time: a new day action hides the reading toast and vice versa.
  const dismissSugar = sugarState.dismiss;
  const runDay = useCallback(
    (a: DayAction) => {
      dismissSugar();
      return run(a);
    },
    [run, dismissSugar],
  );
  const logReading = (r: Reading, time?: string) => {
    onDismiss();
    sugarState.log(r, time);
  };
  const shownToast = sugarState.toast ?? toast;
  const [openKey, setOpenKey] = useState<string | null>(null);
  const openRow: TimelineRow | null = view.rows.find((r) => r.key === openKey) ?? null;
  const closeSheet = useCallback(() => setOpenKey(null), []);
  const nowLabel = formatInTimeZone(new Date(view.now), tz, "h:mm a");
  // While the check is being inked, keep showing the card she tapped; then the next item settles in.
  const [ink, setInk] = useState<{ view: NextUpView; label: string } | null>(null);
  useEffect(() => {
    if (!ink) return;
    const id = window.setTimeout(() => setInk(null), INK_MS);
    return () => window.clearTimeout(id);
  }, [ink]);
  const shown = ink?.view ?? view.nextUp;

  // What she ate under each meal, and her sugar readings in the list, so the day reads in one go.
  const todayFoods = useMemo(() => {
    if (!sugar) return undefined;
    const out: Record<string, string> = {};
    const snacks = sugar.diary.meals.filter((m) => m.type === "snack" && m.food);
    for (const r of view.rows) {
      if (r.kind !== "meal" || !r.meal) continue;
      const m =
        r.meal === "snack"
          ? snacks.find((s) => r.loggedAt && s.eatenAt && new Date(s.eatenAt).getTime() === new Date(r.loggedAt).getTime())
          : sugar.diary.meals.find((x) => x.type === r.meal);
      if (m?.food) out[r.key] = m.food;
    }
    return out;
  }, [sugar, view.rows]);
  const todayReadings = useMemo<TodayReading[] | undefined>(() => {
    if (!sugar) return undefined;
    return sugarState.readings
      .filter((r) => r.careDate === sugar.diary.careDate)
      .map((r) => {
        const cls = classifyReading(r.valueMgdl, r.kind, sugar.targets);
        return {
          key: r.id,
          at: new Date(r.measuredAt).toISOString(),
          timeLabel: formatInTimeZone(new Date(r.measuredAt), tz, "h:mm a"),
          value: r.valueMgdl,
          kind: kindPhrase(r.kind),
          cls,
          status: CLASS_LABEL[cls],
        };
      });
  }, [sugar, sugarState.readings, tz]);
  const openReading = (id: string) => {
    const r = sugarState.readings.find((x) => x.id === id);
    if (r) readingSheet.current?.open({ kind: r.kind, editing: r });
  };

  // In-app alarm: when the next timed dose comes due while Bloom is open, ring once for it.
  const [alarmFor, setAlarmFor] = useState<string | null>(alarmNow && view.nextUp.kind === "take" ? view.nextUp.key : null);
  const [rung, setRung] = useState<Set<string>>(() => new Set(alarmNow ? [view.nextUp.key] : []));
  useEffect(() => {
    const n = view.nextUp;
    if (n.kind !== "take" || !n.at || rung.has(n.key)) return;
    const wait = new Date(n.at).getTime() - new Date(view.now).getTime();
    if (wait <= 0) return; // already due when the page opened: the card itself says so
    const id = window.setTimeout(() => {
      setRung((s) => new Set(s).add(n.key));
      setAlarmFor(n.key);
    }, Math.min(wait, 2 ** 31 - 1));
    return () => window.clearTimeout(id);
  }, [view.nextUp, view.now, rung]);
  return (
    // Full-width wrapper clips the ribbon exactly at the page edge.
    <div className="w-full overflow-x-clip">
    <div className="mx-auto w-full max-w-[1120px] pb-[max(2rem,env(safe-area-inset-bottom))]">
      <header className="flex items-start justify-between gap-4 px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-4 sm:px-6">
        <div>
          <h1 className="font-serif text-[1.625rem] leading-tight">{view.dateLabel}</h1>
          {view.weekLabel ? <p className="mt-1 text-[0.9375rem] text-ink-soft">{view.weekLabel}</p> : null}
          {view.snowflake ? (
            <a href={view.snowflake.href} target="_blank" rel="noopener" className="mt-1 inline-flex min-h-10 items-center gap-1.5 text-[0.9375rem] text-ink-soft underline decoration-rule underline-offset-4">
              <SnowflakeIcon aria-hidden className="size-4 shrink-0" />
              <span>
                Baby Snowflake{view.snowflake.week ? `, week ${view.snowflake.week}` : ""}: {view.snowflake.title}
              </span>
            </a>
          ) : null}
        </div>

      </header>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 md:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] md:items-start md:gap-10 md:px-6">
        <div className="px-5 sm:px-6 md:sticky md:top-6 md:px-0">
          <NextUpCard
            key={shown.key}
            view={shown}
            serverNow={view.now}
            canLog={view.canLog}
            role={view.role}
            run={runDay}
            inked={ink?.label ?? null}
            onInk={(label) => setInk(label ? { view: view.nextUp, label } : null)}
            calendarHref={calendarHref}
          />
          {sugar ? (
            <SugarRow
              diary={sugar.diary}
              readings={sugarState.readings}
              targets={sugar.targets}
              now={new Date(view.now)}
              tz={tz}
              canLog={view.canLog}
              onLog={(kind) => readingSheet.current?.open({ kind })}
              onOpen={openReading}
            />
          ) : null}
          {sugar?.insight ? <DailyInsightCard insight={sugar.insight} /> : null}
        </div>
        <TodayPage
          foods={todayFoods}
          readings={todayReadings}
          onOpenReading={view.canLog ? openReading : undefined}
          rows={view.rows}
          ribbonBefore={view.ribbonBefore}
          nowLabel={nowLabel}
          progress={view.progress}
          onOpen={view.canLog ? (row) => setOpenKey(row.key) : undefined}
          action={<LogMealSheet view={view} tz={tz} run={runDay} food={Boolean(sugar)} recentFoods={sugar?.recentFoods} />}
        >
          <ServingsStrip servings={view.servings} canLog={view.canLog} run={runDay} />
        </TodayPage>
      </div>
      <ItemSheet row={openRow} tz={tz} now={view.now} run={runDay} onClose={closeSheet} withFood={Boolean(sugar)} food={(openRow && todayFoods?.[openRow.key]) || ""} />
      {sugar ? (
        <LogReadingSheet ref={readingSheet} targets={sugar.targets} tz={tz} dayStart={sugar.dayStart} careDate={sugar.diary.careDate} onLog={logReading} onEdit={sugarState.edit} />
      ) : null}
      <UndoToast
        toast={shownToast}
        onUndo={sugarState.toast ? sugarState.undo : onUndo}
        onDismiss={sugarState.toast ? sugarState.dismiss : onDismiss}
      />
      {alarmFor && alarmFor === view.nextUp.key ? <AlarmPrompt view={view.nextUp} run={runDay} onClose={() => setAlarmFor(null)} /> : null}
    </div>
    </div>
  );
}
