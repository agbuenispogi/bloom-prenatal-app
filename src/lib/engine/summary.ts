import { servingWords } from "@/lib/servings-words";
import type { DaySchedule, DoseItem, Medication } from "./types";

// Her prenatal medicines: the only doses History scores. Everything else (Gaviscon, Anmum, Isoxsuprine,
// anything added later) is optional: still listed on the page, but it never lowers the score.
const PRENATAL_SLUG = /^(caltrate|ferrous-sulfate|folic-acid|iron-folic)(-|$)/;
const PRENATAL_NAME = /caltrate|calcium|ferrous|iron|folic|prenatal/i;
export const isPrenatal = (m: Medication) => PRENATAL_SLUG.test(m.slug) || PRENATAL_NAME.test(m.name);

// A care day's adherence, for History and the 9 AM summary email. Pure.
// Counts prenatal doses taken at any time that day: late still counts as taken.
export interface DaySummary {
  careDate: string;
  scheduled: number;     // prenatal doses that applied today (not skipped-with-breakfast)
  taken: number;         // taken, on time or late
  skipped: number;       // she chose to skip
  missed: number;
  open: number;          // still pending (today, not over yet)
  adherencePct: number;  // taken / scheduled, 0–100
  servings: { name: string; doseLabel: string; taken: number; min: number; missed: boolean }[]; // any-time items
  servingsMissed: boolean; // some any-time item below its minimum and not skipped (meaningful once the day is over)
  clean: boolean;          // no prenatal dose missed or still open (optional items don't count)
}

export function summarizeDay(schedule: DaySchedule): DaySummary {
  const doses = schedule.timeline.filter(
    (i): i is DoseItem =>
      i.kind === "dose" && i.rule.ruleType !== "daily_count" && i.reason !== "breakfast skipped" && isPrenatal(i.medication),
  );
  const taken = doses.filter((d) => d.state === "done").length;
  const skipped = doses.filter((d) => d.state === "skipped").length;
  const missed = doses.filter((d) => d.state === "missed").length;
  const open = doses.length - taken - skipped - missed;
  const servings = schedule.anmum.map((a) => ({
    name: a.medication.name,
    doseLabel: a.medication.doseLabel,
    taken: a.taken,
    min: a.min,
    missed: !a.skipped && a.taken < a.min,
  }));
  const servingsMissed = servings.some((x) => x.missed);
  return {
    careDate: schedule.careDate,
    scheduled: doses.length,
    taken,
    skipped,
    missed,
    open,
    adherencePct: doses.length ? Math.round((taken / doses.length) * 100) : 100,
    servings,
    servingsMissed,
    clean: missed === 0 && open === 0,
  };
}

// One line per any-time item: "Anmum Materna: 1 glass", "Gaviscon: not taken".
export function servingLines(s: DaySummary): { text: string; missed: boolean }[] {
  return s.servings.map((x) => ({ text: x.missed ? `${x.name}: not taken` : `${x.name}: ${servingWords(x.name, x.doseLabel).count(x.taken)}`, missed: x.missed }));
}

// Consecutive clean days, counting back from the most recent finished day. `days` newest first.
export function streak(days: DaySummary[]): number {
  let n = 0;
  for (const d of days) {
    if (!d.clean) break;
    n++;
  }
  return n;
}

// A short, kind note. Never guilt: missed things are named plainly, with something to hold onto.
// "recent" = yesterday (History's top, the morning email); "past" = an older page read later.
export function gentleNote(s: DaySummary, streakDays: number, when: "recent" | "past" = "recent"): string {
  if (s.scheduled === 0) return "A quiet page. Rest is part of the plan too.";
  const all = s.clean && s.skipped === 0;
  if (when === "past") {
    if (all) return "All prenatal meds taken that day.";
    if (s.clean) return "Prenatal meds taken that day, one or two skipped.";
    if (s.missed <= 1) return "One slipped by that day, and that's okay.";
    return "A few things slipped by that day. It happens.";
  }
  if (all) {
    return streakDays > 1 ? `All prenatal meds taken, ${streakDays} days in a row. You and baby are in good rhythm.` : "All prenatal meds taken. Well done.";
  }
  if (s.clean) return "Prenatal meds taken, one or two skipped. That's okay.";
  if (s.missed <= 1) return "Nearly everything taken. One slipped by, and that's okay. Today is a fresh page.";
  return "Some doses slipped by. That happens. Today is a fresh page, and Bloom will be right there with you.";
}
