import { describe, expect, it } from "vitest";
import {
  buildWeek,
  CLASS_LABEL,
  classifyReading,
  dailyInsight,
  dayLabel,
  diaryCsv,
  dueChecks,
  foodAfterLastCheck,
  lastCheckAt,
  groupDays,
  isAbove,
  KIND_LABEL,
  mealBefore,
  mealOfKind,
  primaryCheck,
  summarize,
  sugarDayLine,
  targetFor,
  watchItems,
  type GlucoseTargets,
  type MealEntry,
  type Reading,
} from "./index";

const TZ = "Asia/Manila";
const START = "04:00";
const at = (local: string) => new Date(`${local.replace(" ", "T")}:00+08:00`);
const T: GlucoseTargets = { fastingMax: 95, postMealMax: 140, aboveBand: 20, lowAlert: 60, checkAfterMin: 60 };

// Her paper diary for 17 and 18 December (Manila times).
const rawMeals = [
  { id: "b17", type: "breakfast" as const, eatenAt: at("2026-12-17 06:30"), food: "Longganisa, boiled egg, white rice, water" },
  { id: "l17", type: "lunch" as const, eatenAt: at("2026-12-17 13:56"), food: "Chicken, rice, fries, BamYan, water" },
  { id: "d17", type: "dinner" as const, eatenAt: at("2026-12-17 19:55"), food: "Fried bangus, white rice, water" },
  { id: "s17", type: "snack" as const, eatenAt: at("2026-12-18 01:20"), food: "Lemon Puff biscuit (2 pcs), water" },
  { id: "b18", type: "breakfast" as const, eatenAt: at("2026-12-18 08:15"), food: "Lemon Puff biscuit (2 pcs), Anmum Materna" },
  { id: "l18", type: "lunch" as const, eatenAt: at("2026-12-18 12:31"), food: "Rice, sinigang (pork, broth, okra, kangkong), strawberries (3 pcs), water" },
  { id: "planned", type: "dinner" as const, eatenAt: null, food: null },
];
const rawReadings = [
  { id: "r1", kind: "after_lunch" as const, valueMgdl: 205, measuredAt: at("2026-12-17 14:56"), mealLogId: "l17", notes: null },
  { id: "r2", kind: "after_dinner" as const, valueMgdl: 128, measuredAt: at("2026-12-17 20:55"), mealLogId: null, notes: null },
  { id: "r3", kind: "fasting" as const, valueMgdl: 77, measuredAt: at("2026-12-18 08:05"), mealLogId: null, notes: null },
  { id: "r4", kind: "after_breakfast" as const, valueMgdl: 146, measuredAt: at("2026-12-18 09:15"), mealLogId: "b18", notes: "felt fine" },
];
const days = groupDays(rawMeals, rawReadings, TZ, START);
const meals: MealEntry[] = days.flatMap((d) => d.meals);
const readings: Reading[] = days.flatMap((d) => d.readings);
const d18 = { careDate: "2026-12-18" };

describe("classifyReading", () => {
  it("uses fasting_max for fasting and post_meal_max for everything else", () => {
    expect(classifyReading(95, "fasting", T)).toBe("in_range");
    expect(classifyReading(96, "fasting", T)).toBe("a_little_above");
    expect(classifyReading(115, "fasting", T)).toBe("a_little_above");
    expect(classifyReading(116, "fasting", T)).toBe("above");
    expect(classifyReading(140, "after_lunch", T)).toBe("in_range");
    expect(classifyReading(146, "after_breakfast", T)).toBe("a_little_above");
    expect(classifyReading(205, "after_lunch", T)).toBe("above");
    expect(classifyReading(130, "other", T)).toBe("in_range");
  });
  it("flags readings below the low alert", () => {
    expect(classifyReading(59, "fasting", T)).toBe("low");
    expect(classifyReading(60, "after_dinner", T)).toBe("in_range");
  });
  it("changing a target re-classifies old readings", () => {
    expect(classifyReading(146, "after_breakfast", T)).toBe("a_little_above");
    expect(classifyReading(146, "after_breakfast", { ...T, postMealMax: 150 })).toBe("in_range");
    expect(classifyReading(146, "after_breakfast", { ...T, postMealMax: 120 })).toBe("above");
  });
  it("has helpers and plain labels", () => {
    expect(targetFor("fasting", T)).toBe(95);
    expect(targetFor("after_dinner", T)).toBe(140);
    expect(isAbove("above") && isAbove("a_little_above")).toBe(true);
    expect(isAbove("in_range") || isAbove("low")).toBe(false);
    expect(CLASS_LABEL.in_range).toBe("Within your target");
    expect(KIND_LABEL.after_lunch).toBe("After lunch");
    expect(mealOfKind("after_breakfast")).toBe("breakfast");
    expect(mealOfKind("after_dinner")).toBe("dinner");
    expect(mealOfKind("fasting")).toBeNull();
  });
});

describe("groupDays", () => {
  it("puts a 01:20 snack on the previous care day", () => {
    const d17 = days.find((d) => d.careDate === "2026-12-17")!;
    expect(d17.meals.map((m) => m.id)).toContain("s17");
    expect(days.find((d) => d.careDate === "2026-12-18")!.meals.map((m) => m.id)).not.toContain("s17");
  });
  it("sorts any number of days newest first", () => {
    const g = groupDays([], [
      { id: "a", kind: "fasting", valueMgdl: 80, measuredAt: at("2026-12-10 07:00"), mealLogId: null, notes: null },
      { id: "b", kind: "fasting", valueMgdl: 80, measuredAt: at("2026-12-12 07:00"), mealLogId: null, notes: null },
      { id: "c", kind: "fasting", valueMgdl: 80, measuredAt: at("2026-12-11 07:00"), mealLogId: null, notes: null },
    ], TZ, START);
    expect(g.map((d) => d.careDate)).toEqual(["2026-12-12", "2026-12-11", "2026-12-10"]);
  });
  it("skips meals that were only planned and sorts newest first", () => {
    expect(meals.map((m) => m.id)).not.toContain("planned");
    expect(days.map((d) => d.careDate)).toEqual(["2026-12-18", "2026-12-17"]);
  });
});

describe("dueChecks", () => {
  it("asks for a fasting reading before anything is eaten", () => {
    const checks = dueChecks({ careDate: "2026-12-19" }, meals, readings, T, at("2026-12-19 07:00"));
    expect(checks).toEqual([{ kind: "fasting", meal: null, dueAt: null, status: "due" }]);
    expect(primaryCheck(checks)?.kind).toBe("fasting");
  });
  it("drops the fasting prompt once she has a fasting reading or has eaten", () => {
    expect(dueChecks(d18, meals, readings, T, at("2026-12-18 12:00")).some((c) => c.kind === "fasting")).toBe(false);
    const ate = [{ id: "x", careDate: "2026-12-20", type: "snack" as const, eatenAt: at("2026-12-20 06:00"), food: null }];
    expect(dueChecks({ careDate: "2026-12-20" }, ate, [], T, at("2026-12-20 06:10"))).toEqual([]);
  });
  it("a missing reading after lunch is upcoming, then due, then late", () => {
    const lunch = (now: string) => dueChecks(d18, meals, readings, T, at(now)).find((c) => c.kind === "after_lunch")!;
    expect(lunch("2026-12-18 13:00")).toMatchObject({ meal: "lunch", status: "upcoming", dueAt: at("2026-12-18 13:31") });
    expect(lunch("2026-12-18 13:31").status).toBe("due");
    expect(lunch("2026-12-18 14:00").status).toBe("due");
    expect(lunch("2026-12-18 14:01").status).toBe("late");
  });
  it("a meal with a reading after it needs no check", () => {
    const checks = dueChecks(d18, meals, readings, T, at("2026-12-18 13:40"));
    expect(checks.map((c) => c.kind)).toEqual(["after_lunch"]);
  });
  it("follows check_after_minutes", () => {
    const c = dueChecks(d18, meals, readings, { ...T, checkAfterMin: 120 }, at("2026-12-18 13:40")).find((x) => x.kind === "after_lunch")!;
    expect(c.dueAt).toEqual(at("2026-12-18 14:31"));
    expect(c.status).toBe("upcoming");
  });
});

describe("primaryCheck", () => {
  it("is null with nothing open", () => expect(primaryCheck([])).toBeNull());
  it("prefers the earliest due or late check over an upcoming one", () => {
    const checks = [
      { kind: "after_dinner" as const, meal: "dinner" as const, dueAt: at("2026-12-18 21:00"), status: "upcoming" as const },
      { kind: "after_lunch" as const, meal: "lunch" as const, dueAt: at("2026-12-18 13:31"), status: "late" as const },
      { kind: "after_breakfast" as const, meal: "breakfast" as const, dueAt: at("2026-12-18 09:15"), status: "late" as const },
    ];
    expect(primaryCheck(checks)?.kind).toBe("after_breakfast");
    expect(primaryCheck([checks[0]!])?.kind).toBe("after_dinner");
  });
  it("the fasting prompt (no time) comes before timed checks", () => {
    const late = { kind: "after_lunch" as const, meal: "lunch" as const, dueAt: at("2026-12-18 13:31"), status: "late" as const };
    const fasting = { kind: "fasting" as const, meal: null, dueAt: null, status: "due" as const };
    expect(primaryCheck([late, fasting])?.kind).toBe("fasting");
    expect(primaryCheck([fasting, late])?.kind).toBe("fasting");
  });
});

describe("buildWeek", () => {
  const week = buildWeek(days, T);
  it("one row per care day, newest first, labelled like 'Fri 18'", () => {
    expect(week.map((w) => w.label)).toEqual(["Fri 18", "Thu 17"]);
    expect(dayLabel("2026-12-20")).toBe("Sun 20");
  });
  it("fills fasting and meal cells with reading, class, food and time", () => {
    const [fri, thu] = week as [(typeof week)[0], (typeof week)[0]];
    expect(fri.fasting).toMatchObject({ cls: "in_range", food: null, mealAt: null });
    expect(fri.fasting.reading?.valueMgdl).toBe(77);
    expect(fri.breakfast).toMatchObject({ cls: "a_little_above", food: "Lemon Puff biscuit (2 pcs), Anmum Materna" });
    expect(fri.lunch).toMatchObject({ reading: null, cls: null, extra: 0 }); // a missing reading
    expect(fri.lunch.food).toContain("sinigang");
    expect(fri.dinner).toMatchObject({ reading: null, food: null, mealAt: null });
    expect(thu.lunch).toMatchObject({ cls: "above", mealAt: at("2026-12-17 13:56") });
    expect(thu.dinner.cls).toBe("in_range");
    expect(thu.snacks).toEqual([{ food: "Lemon Puff biscuit (2 pcs), water", eatenAt: at("2026-12-18 01:20") }]);
  });
  it("shows the latest of several readings and counts the rest, and lists 'other' readings", () => {
    const extra: Reading[] = [
      { id: "a", careDate: "2026-12-19", kind: "fasting", valueMgdl: 90, measuredAt: at("2026-12-19 07:00"), mealLogId: null, notes: null },
      { id: "b", careDate: "2026-12-19", kind: "fasting", valueMgdl: 99, measuredAt: at("2026-12-19 07:30"), mealLogId: null, notes: null },
      { id: "c", careDate: "2026-12-19", kind: "other", valueMgdl: 58, measuredAt: at("2026-12-19 16:00"), mealLogId: null, notes: "dizzy" },
      { id: "d", careDate: "2026-12-19", kind: "other", valueMgdl: 100, measuredAt: at("2026-12-19 10:00"), mealLogId: null, notes: null },
    ];
    const [row] = buildWeek([{ careDate: "2026-12-19", meals: [], readings: extra }], T);
    expect(row!.fasting).toMatchObject({ extra: 1, cls: "a_little_above" });
    expect(row!.fasting.reading?.valueMgdl).toBe(99);
    expect(row!.other.map((r) => r.id)).toEqual(["d", "c"]);
  });
  it("sorts days given oldest first, and snacks by time", () => {
    const snacks: MealEntry[] = [
      { id: "s2", careDate: "2026-12-21", type: "snack", eatenAt: at("2026-12-21 23:00"), food: "Crackers" },
      { id: "s1", careDate: "2026-12-21", type: "snack", eatenAt: at("2026-12-21 15:00"), food: "Banana" },
    ];
    const rows = buildWeek([{ careDate: "2026-12-20", meals: [], readings: [] }, { careDate: "2026-12-21", meals: snacks, readings: [] }], T);
    expect(rows.map((r) => r.careDate)).toEqual(["2026-12-21", "2026-12-20"]);
    expect(rows[0]!.snacks.map((x) => x.food)).toEqual(["Banana", "Crackers"]);
  });
  it("changing a target re-classifies the week", () => {
    expect(buildWeek(days, { ...T, postMealMax: 210 })[1]!.lunch.cls).toBe("in_range");
  });
});

describe("foodAfterLastCheck", () => {
  it("lists what she ate after the day's last check (the food before the next fasting check)", () => {
    expect(lastCheckAt("2026-12-17", readings)).toEqual(at("2026-12-17 20:55"));
    expect(foodAfterLastCheck("2026-12-17", meals, readings)).toEqual([
      { type: "snack", food: "Lemon Puff biscuit (2 pcs), water", eatenAt: at("2026-12-18 01:20") },
    ]);
  });
  it("is empty when nothing was eaten after the last check, or the day had no check", () => {
    expect(foodAfterLastCheck("2026-12-18", meals.filter((m) => m.id !== "l18"), readings)).toEqual([]);
    expect(foodAfterLastCheck("2026-12-16", meals, readings)).toEqual([]);
  });
});

describe("watchItems", () => {
  it("picks out starchy and sweet items, not sugar-free ones or Anmum", () => {
    expect(watchItems("water, brown rice, ice lemon tea, brocoli, sweet and sour fish")).toEqual(["brown rice", "ice lemon tea", "sweet and sour fish"]);
    expect(watchItems("coke zero, pepsi black no sugar, low sugar bread, salmon")).toEqual([]);
    expect(watchItems("Lemon Puff biscuit (2 pcs) and Anmum Materna, anmum materna")).toEqual(["Lemon Puff biscuit (2 pcs)"]);
    expect(watchItems("sinigang (baboy, rice, okra)")).toEqual(["sinigang (baboy, rice, okra)"]);
  });
});

describe("dailyInsight", () => {
  const past = days.filter((d) => d.careDate === "2026-12-17");
  it("sums up yesterday and names the food behind high and in-range meals", () => {
    const i = dailyInsight(past, "2026-12-17", T)!;
    expect(i.yesterday).toMatchObject({ count: 2, inRange: 1, low: 0, highest: { value: 205, kind: "after_lunch" } });
    expect(i.high).toMatchObject([{ value: 205, day: "Thu 17", meal: "lunch", watch: ["rice", "fries"] }]);
    expect(i.good).toMatchObject([{ value: 128, meal: "dinner" }]);
  });
  it("doesn't call a meal good from a check taken long after it", () => {
    const late = past.map((d) => ({ ...d, readings: d.readings.map((r) => (r.id === "r2" ? { ...r, measuredAt: at("2026-12-17 21:50") } : r)) }));
    expect(dailyInsight(late, "2026-12-17", T)!.good).toEqual([]);
  });
  it("still shows the week when yesterday has no checks, and nothing with no readings at all", () => {
    expect(dailyInsight(past, "2026-12-18", T)!.yesterday).toMatchObject({ count: 0, highest: null });
    expect(dailyInsight(past.map((d) => ({ ...d, readings: [] })), "2026-12-17", T)).toBeNull();
  });
});

describe("summarize", () => {
  const range = { from: "2026-12-17", to: "2026-12-18" };
  const s = summarize(readings, meals, T, range);
  it("names after lunch as the highest (205)", () => {
    expect(s.highestKind).toBe("after_lunch");
    expect(s.kinds.find((k) => k.kind === "after_lunch")).toMatchObject({ count: 1, average: 205, lowest: 205, highest: 205, above: 1, abovePct: 100, target: 140 });
    expect(s.kinds.find((k) => k.kind === "fasting")).toMatchObject({ count: 1, average: 77, above: 0, abovePct: 0, target: 95 });
    expect(s.kinds.find((k) => k.kind === "other")).toMatchObject({ count: 0, average: null, lowest: null, highest: null, abovePct: 0 });
    expect(s.days).toBe(2);
  });
  it("pairs every above-target reading with the food eaten before it, highest first", () => {
    expect(s.aboveTarget.map((a) => [a.reading.valueMgdl, a.cls, a.meal?.food])).toEqual([
      [205, "above", "Chicken, rice, fries, BamYan, water"],
      [146, "a_little_above", "Lemon Puff biscuit (2 pcs), Anmum Materna"],
    ]);
  });
  it("respects the date range", () => {
    const only18 = summarize(readings, meals, T, { from: "2026-12-18", to: "2026-12-18" });
    expect(only18.highestKind).toBe("after_breakfast");
    expect(only18.aboveTarget).toHaveLength(1);
    expect(summarize([], meals, T, range)).toMatchObject({ highestKind: null, aboveTarget: [], days: 0 });
  });
  it("changing a target re-classifies old readings", () => {
    const loose = summarize(readings, meals, { ...T, postMealMax: 150 }, range);
    expect(loose.aboveTarget.map((a) => a.reading.valueMgdl)).toEqual([205]);
    expect(loose.kinds.find((k) => k.kind === "after_breakfast")!.above).toBe(0);
  });
});

describe("mealBefore", () => {
  const r = (over: Partial<Reading>): Reading => ({ id: "x", careDate: "2026-12-18", kind: "other", valueMgdl: 170, measuredAt: at("2026-12-18 15:00"), mealLogId: null, notes: null, ...over });
  it("uses the linked meal first", () => expect(mealBefore(r({ mealLogId: "b18" }), meals)?.id).toBe("b18"));
  it("falls back to that day's matching meal when the link is gone", () => expect(mealBefore(r({ kind: "after_lunch", mealLogId: "deleted" }), meals)?.id).toBe("l18"));
  it("uses the latest earlier meal for 'other' readings", () => expect(mealBefore(r({}), meals)?.id).toBe("l18"));
  it("a reading with no meal before it has none", () => {
    expect(mealBefore(r({ measuredAt: at("2026-12-18 05:00") }), meals)).toBeNull();
    expect(mealBefore(r({ kind: "after_dinner" }), meals)?.id).toBe("l18"); // no dinner yet: latest earlier meal
    expect(mealBefore(r({ kind: "fasting", measuredAt: at("2026-12-18 13:00") }), meals)).toBeNull();
  });
});

describe("sugarDayLine", () => {
  const thu = readings.filter((r) => r.careDate === "2026-12-17");
  const r = (v: number, kind: Reading["kind"] = "other"): Reading => ({ id: `${v}`, careDate: "2026-12-19", kind, valueMgdl: v, measuredAt: at("2026-12-19 10:00"), mealLogId: null, notes: null });
  it("counts readings, those over target and names the highest", () => {
    expect(sugarDayLine(thu, T)).toBe("Blood sugar: 2 readings, 1 over target, highest 205 after lunch.");
    expect(sugarDayLine([r(146, "after_breakfast"), r(205, "after_lunch"), r(150, "after_dinner")], T)).toBe("Blood sugar: 3 readings, 3 over target, highest 205 after lunch.");
  });
  it("says when nothing was logged or all were within target", () => {
    expect(sugarDayLine([], T)).toBe("Blood sugar: no readings logged.");
    expect(sugarDayLine([r(90, "fasting")], T)).toBe("Blood sugar: 1 reading, all within target.");
  });
  it("mentions readings below the low alert", () => {
    expect(sugarDayLine([r(55), r(90)], T)).toBe("Blood sugar: 2 readings, 1 below the low alert.");
    expect(sugarDayLine([r(55), r(170)], T)).toBe("Blood sugar: 2 readings, 1 over target, 1 below the low alert, highest 170.");
  });
});

describe("diaryCsv", () => {
  it("writes the header and every entry, oldest day first, in time order", () => {
    const lines = diaryCsv(days, T, TZ).replace(/^\uFEFF/, "").trimEnd().split("\r\n");
    expect(lines[0]).toBe("Date,Time,Meal,Entry,Food,Blood sugar (mg/dL),Status,Notes");
    expect(lines.slice(1, 7)).toEqual([
      '2026-12-17,6:30 AM,Breakfast,Meal,"Longganisa, boiled egg, white rice, water",,,',
      '2026-12-17,1:56 PM,Lunch,Meal,"Chicken, rice, fries, BamYan, water",,,',
      "2026-12-17,2:56 PM,Lunch,After lunch,,205,Above your target,",
      '2026-12-17,7:55 PM,Dinner,Meal,"Fried bangus, white rice, water",,,',
      "2026-12-17,8:55 PM,Dinner,After dinner,,128,Within your target,",
      '2026-12-17,1:20 AM,Snack,Meal,"Lemon Puff biscuit (2 pcs), water",,,',
    ]);
    expect(lines).toContain("2026-12-18,8:05 AM,,Fasting,,77,Within your target,");
    expect(lines).toContain("2026-12-18,9:15 AM,Breakfast,After breakfast,,146,A little above your target,felt fine");
    expect(lines).toHaveLength(1 + 10);
  });
  it("quotes commas, quotes and line breaks, and starts with a BOM", () => {
    const d = [{ careDate: "2026-12-19", meals: [{ id: "x", careDate: "2026-12-19", type: "lunch" as const, eatenAt: at("2026-12-19 12:00"), food: 'Rice, "pancit"\nwater' }, { id: "y", careDate: "2026-12-19", type: "dinner" as const, eatenAt: null, food: null }], readings: [] }];
    const csv = diaryCsv([{ careDate: "2026-12-17", meals: [], readings: [] }, ...d, { careDate: "2026-12-18", meals: [], readings: [] }], T, TZ);
    expect(csv.startsWith("\uFEFFDate,")).toBe(true);
    expect(csv).toContain('"Rice, ""pancit""\nwater"');
  });
});
