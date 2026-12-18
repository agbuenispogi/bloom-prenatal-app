"use client";

import { deleteReading, editReading, logReading } from "@/app/actions/sugar";
import { runDayActions } from "@/app/actions/day";
import type { EngineInput } from "@/lib/engine";
import { HomeView, type SugarHome } from "./home-view";
import { useDay, type ViewOpts } from "./use-day";

const SAVE = { log: logReading, edit: editReading, remove: deleteReading };

// Live Home: taps update the screen at once; runDayActions saves them and the server streams the saved day back.
export function HomeLive({ input, opts, tz, sugar = null }: { input: EngineInput; opts: ViewOpts; tz: string; sugar?: Omit<SugarHome, "save"> | null }) {
  const { view, run, toast, undo, dismiss } = useDay(input, opts, runDayActions);
  return (
    <HomeView
      view={view}
      tz={tz}
      run={run}
      toast={toast}
      onUndo={undo}
      onDismiss={dismiss}
      calendarHref="/api/ics/next"
      sugar={sugar ? { ...sugar, save: SAVE } : null}
    />
  );
}
