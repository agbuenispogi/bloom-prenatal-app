import { ForkKnifeIcon } from "@phosphor-icons/react/ssr";
import { classifyReading, type DiaryDay, type GlucoseTargets } from "@/lib/glucose";
import { clockLabel, MEAL_LABEL } from "./format";
import { kindPhrase, statusWord, SugarMark, SugarValue } from "./sugar-mark";

// A past day's blood sugar readings and what she ate, in time order (History, read-only).
export function DayReadings({ diary, targets, tz }: { diary: DiaryDay; targets: GlucoseTargets; tz: string }) {
  const entries = [
    ...diary.meals.filter((m) => m.eatenAt && m.food).map((m) => ({ at: m.eatenAt!, meal: m, reading: null })),
    ...diary.readings.map((r) => ({ at: r.measuredAt, meal: null, reading: r })),
  ].sort((a, b) => a.at.getTime() - b.at.getTime());
  if (!diary.readings.length) return null;
  return (
    <section aria-labelledby="day-sugar" className="px-5 pb-8 sm:px-6">
      <h2 id="day-sugar" className="mb-2 font-serif text-xl">
        Blood sugar
      </h2>
      <ol className="cloth overflow-hidden rounded-[16px]">
        {entries.map((e) => {
          if (e.meal) {
            return (
              <li key={`m-${e.meal.id}`} className="flex gap-3 border-t border-rule px-4 py-3 first:border-t-0">
                <ForkKnifeIcon aria-hidden className="mt-0.5 size-5 shrink-0 text-ink-soft" />
                <p className="min-w-0 flex-1 text-[0.9375rem] text-pretty">
                  <span className="font-medium">{MEAL_LABEL[e.meal.type]}</span> <span className="font-mono tnum text-[0.875rem] text-ink-soft">{clockLabel(e.at, tz)}</span>
                  <span className="block text-ink-soft">{e.meal.food}</span>
                </p>
              </li>
            );
          }
          const r = e.reading!;
          const cls = classifyReading(r.valueMgdl, r.kind, targets);
          return (
            <li key={`r-${r.id}`} className="flex gap-3 border-t border-rule px-4 py-3 first:border-t-0">
              <SugarMark cls={cls} className="mt-0.5 size-5" />
              <div className="min-w-0 flex-1">
                <p className="text-base">
                  <SugarValue value={r.valueMgdl} cls={cls} /> {kindPhrase(r.kind)}
                </p>
                <p className="text-[0.875rem] text-ink-soft">
                  <span className="font-mono tnum">{clockLabel(e.at, tz)}</span>, {statusWord(cls).toLowerCase()}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
