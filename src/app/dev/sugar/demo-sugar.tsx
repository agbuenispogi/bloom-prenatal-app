"use client";

import { useMemo, useState } from "react";
import { AppFrame } from "@/components/shell/app-frame";
import { SugarPage } from "@/components/sugar/sugar-page";
import type { SugarSave } from "@/components/sugar/use-sugar";
import type { Reading } from "@/lib/glucose";
import { DEMO_TARGETS, DEMO_TODAY, DEMO_TZ, SUGAR_SCENARIOS, type SugarScenario } from "@/lib/demo/sugar";
import { wallTime } from "@/lib/engine";

// The demo's "server" for readings: keeps them in memory after a short network-like wait.
export function useDemoReadings(initial: Reading[], careDate: string) {
  const [readings, setReadings] = useState(initial);
  const save = useMemo<SugarSave>(() => {
    const wait = () => new Promise((r) => setTimeout(r, 300));
    return {
      log: async (r) => {
        await wait();
        const measuredAt = r.time ? wallTime(careDate, r.time, DEMO_TZ, "04:00") : new Date();
        setReadings((cur) => [...cur, { id: r.id, careDate, kind: r.kind, valueMgdl: r.value, measuredAt, mealLogId: null, notes: r.notes ?? null }]);
        return { ok: true };
      },
      edit: async (r) => {
        await wait();
        setReadings((cur) => cur.map((x) => (x.id === r.id ? { ...x, kind: r.kind, valueMgdl: r.value, notes: r.notes ?? null, measuredAt: r.time ? wallTime(r.careDate, r.time, DEMO_TZ, "04:00") : x.measuredAt } : x)));
        return { ok: true };
      },
      remove: async (id) => {
        await wait();
        setReadings((cur) => cur.filter((x) => x.id !== id));
        return { ok: true };
      },
    };
  }, [careDate]);
  return { readings, save };
}

export function DemoSugar({ scenario, view, role }: { scenario: SugarScenario; view: "week" | "trends" | "log"; role: "patient" | "caregiver" }) {
  const days = useMemo(() => SUGAR_SCENARIOS[scenario].days(), [scenario]);
  const { readings, save } = useDemoReadings(days.flatMap((d) => d.readings), DEMO_TODAY);
  const shown = days.map((d) => ({ ...d, readings: readings.filter((r) => r.careDate === d.careDate) }));
  const extra = readings.filter((r) => !days.some((d) => d.careDate === r.careDate));
  const all = extra.length ? [{ careDate: DEMO_TODAY, meals: [], readings: extra }, ...shown] : shown;
  return (
    <AppFrame hrefPrefix="/dev" sugar>
      <SugarPage
        days={all}
        targets={DEMO_TARGETS}
        tz={DEMO_TZ}
        dayStart="04:00"
        today={DEMO_TODAY}
        canLog={role === "patient"}
        viewer={role}
        initialView={view}
        save={save}
        exportHref={null}
        settingsHref="/dev/settings"
      />
    </AppFrame>
  );
}
