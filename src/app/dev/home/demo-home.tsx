"use client";

import { useCallback, useMemo, useState } from "react";
import { HomeView } from "@/components/day/home-view";
import { useDay } from "@/components/day/use-day";
import { AppFrame } from "@/components/shell/app-frame";
import type { EngineInput } from "@/lib/engine";
import { dailyInsight } from "@/lib/glucose";
import { DEMO_DUE_DATE, SCENARIOS, type ScenarioKey } from "@/lib/demo/scenarios";
import { DEMO_TARGETS, DEMO_TODAY, SUGAR_SCENARIOS } from "@/lib/demo/sugar";
import { useDemoReadings } from "../sugar/demo-sugar";
import { applyAction } from "@/lib/view/apply";
import type { DayAction, DayActionResult } from "@/lib/view/home";

// The demo's "server": applies the actions to the local day like runDayActions would, after a short network-like
// wait, and advances the scenario clock a minute so the next tap is later than the last.

export function DemoHome({ scenario, role, alarm = false }: { scenario: ScenarioKey; role: "patient" | "caregiver"; alarm?: boolean }) {
  const [input, setInput] = useState<EngineInput>(() => SCENARIOS[scenario].input());
  const opts = useMemo(() => ({ dueDate: DEMO_DUE_DATE, role, canLog: role === "patient" }), [role]);
  const save = useCallback(async (actions: DayAction[]): Promise<DayActionResult> => {
    await new Promise((r) => setTimeout(r, 400));
    setInput((cur) => {
      const now = new Date(cur.now.getTime() + 60_000);
      return actions.reduce((acc, a) => applyAction(acc, a, now), { ...cur, now });
    });
    return { ok: true };
  }, []);
  const { view, run, toast, undo, dismiss } = useDay(input, opts, save);
  // The sugar-due scenario shows the blood sugar diary on Today.
  const withSugar = scenario === "sugar-due";
  const today = useMemo(() => SUGAR_SCENARIOS.due.days().find((d) => d.careDate === DEMO_TODAY)!, []);
  const insight = useMemo(() => dailyInsight(SUGAR_SCENARIOS.due.days().filter((d) => d.careDate < DEMO_TODAY), "2026-12-17", DEMO_TARGETS), []);
  const demo = useDemoReadings(withSugar ? today.readings : [], DEMO_TODAY);
  const sugar = withSugar
    ? { targets: DEMO_TARGETS, diary: { ...today, readings: demo.readings }, recentFoods: ["Rice, sinigang, water", "Lemon Puff biscuit (2 pcs), Anmum Materna", "Fried bangus, white rice, water"], dayStart: "04:00", insight, save: demo.save }
    : null;
  return (
    <AppFrame hrefPrefix="/dev" sugar={withSugar}>
      <HomeView view={view} tz={input.settings.tz} run={run} toast={toast} onUndo={undo} onDismiss={dismiss} alarmNow={alarm} sugar={sugar} />
    </AppFrame>
  );
}
