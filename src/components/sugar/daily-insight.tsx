import type { DailyInsight, InsightMeal } from "@/lib/glucose";
import { dayLong, MEAL_LABEL } from "./format";
import { kindPhrase, LOW_NOTE, statusWord, SugarMark } from "./sugar-mark";

// Today's daily summary of food and blood sugar, from her own diary. Always open, so it gets seen.
export function DailyInsightCard({ insight }: { insight: DailyInsight }) {
  const { yesterday: y, high, good } = insight;
  const all = y.count > 0 && y.inRange === y.count;
  return (
    <section aria-labelledby="daily-insight" className="cloth mt-3 flex flex-col gap-4 rounded-[16px] px-4 py-4">
      <div>
        <h2 id="daily-insight" className="text-lg font-semibold leading-snug">Your daily sugar summary</h2>
        <p className="text-[0.875rem] text-ink-soft">Yesterday, {dayLong(y.careDate)}</p>
        <p className="tnum mt-2 text-base text-pretty">
          {!y.count
            ? "No sugar checks logged."
            : all
              ? `${y.count === 1 ? "Your check was" : `All ${y.count} checks were`} within target.`
              : `${y.inRange} of ${y.count} checks within target.`}
          {y.highest ? ` Highest: ${y.highest.value}${kindPhrase(y.highest.kind) ? ` ${kindPhrase(y.highest.kind)}` : ""}.` : ""}
          {y.low ? ` ${y.low} below your low alert. ${LOW_NOTE}` : ""}
        </p>
      </div>
      {high.length ? <Meals title="Go easy on these" note="Starchy or sweet food in meals that ran high" rows={high} text={(m) => (m.watch.length ? m.watch.join(", ") : m.food)} /> : null}
      {good.length ? <Meals title="Stayed within target" note="Your lowest reading for each meal" rows={good} text={(m) => m.food} /> : null}
      <p className="border-t border-rule pt-3 text-[0.8125rem] leading-snug text-ink-soft">
        From your diary, last 7 days. Portions and snacks also matter. Check with your OB before changing your diet.
      </p>
    </section>
  );
}

function Meals({ title, note, rows, text }: { title: string; note: string; rows: InsightMeal[]; text: (m: InsightMeal) => string }) {
  return (
    <div>
      <h3 className="text-base font-semibold leading-snug">{title}</h3>
      <p className="text-[0.8125rem] text-ink-soft">{note}</p>
      <ul className="mt-2 flex flex-col gap-2.5">
        {rows.map((m) => (
          <li key={m.id} className="grid grid-cols-[3.75rem_minmax(0,1fr)] gap-x-2">
            <span className="flex h-6 items-center gap-1.5">
              <SugarMark cls={m.cls} className="size-4" />
              <span className="font-mono tnum text-base font-medium">{m.value}</span>
              <span className="sr-only"> mg/dL, {statusWord(m.cls)}. </span>
            </span>
            <span className="min-w-0">
              <span className="block text-base leading-6 break-words">{text(m)}</span>
              <span className="block text-[0.8125rem] text-ink-soft">{m.day}, {MEAL_LABEL[m.meal].toLowerCase()}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
