"use client";

import { CheckIcon, PlusIcon, ForkKnifeIcon, XIcon } from "@phosphor-icons/react/ssr";
import { formatInTimeZone } from "date-fns-tz";
import { useEffect, useId, useRef, useState } from "react";
import type { MainMeal } from "@/lib/engine";
import type { DayAction, DayActionResult, HomeView } from "@/lib/view/home";

type MealChoice = MainMeal | "snack";
type When = "now" | "soon" | "earlier";

const LABEL: Record<MealChoice, string> = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snack" };

function Choice({ name, value, checked, onChange, disabled, fit = false, children }: { name: string; value: string; checked: boolean; onChange: () => void; disabled?: boolean; fit?: boolean; children: React.ReactNode }) {
  return (
    <label
      className={`relative flex min-h-12 ${fit ? "flex-auto whitespace-nowrap" : "flex-1"} cursor-pointer items-center justify-center rounded-[14px] border px-3 text-center text-base transition-colors duration-150 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ribbon ${checked ? "border-transparent bg-ribbon-fill font-bold text-ribbon-fill-ink" : "border-rule bg-card text-ink"} ${disabled ? "cursor-not-allowed opacity-70" : ""}`}
    >
      <input type="radio" name={name} value={value} checked={checked} onChange={onChange} disabled={disabled} className="sr-only" />
      {children}
    </label>
  );
}

// A bottom sheet (native <dialog>) for logging a meal or snack: now, in a little while, or earlier today.
export function LogMealSheet({
  view,
  tz,
  run,
  food: withFood = false,
  recentFoods = [],
}: {
  view: HomeView;
  tz: string;
  run: (a: DayAction) => Promise<DayActionResult>;
  food?: boolean; // blood sugar diary on: ask (optionally) what she ate
  recentFoods?: string[];
}) {
  const foodId = useId();
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const firstOpen = view.meals.find((m) => !m.eaten && !m.skipped)?.meal ?? "snack";
  const [meal, setMeal] = useState<MealChoice>(firstOpen);
  const [when, setWhen] = useState<When>("now");
  const [time, setTime] = useState(() => formatInTimeZone(new Date(view.now), tz, "HH:mm"));
  const [error, setError] = useState<string | null>(null);
  const [food, setFood] = useState("");
  const pending = false;

  const info = meal === "snack" ? null : view.meals.find((m) => m.meal === meal)!;
  const canSoon = Boolean(info && !info.eaten);
  const effectiveWhen: When = when === "soon" && !canSoon ? "now" : when;

  useEffect(() => {
    const d = dialog.current;
    const onClose = () => setError(null);
    d?.addEventListener("close", onClose);
    return () => d?.removeEventListener("close", onClose);
  }, []);

  const open = () => {
    setMeal(firstOpen);
    setWhen("now");
    setTime(formatInTimeZone(new Date(view.now), tz, "HH:mm"));
    setFood("");
    dialog.current?.showModal();
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    let action: DayAction;
    const ate = withFood && food.trim() ? { food: food.trim().slice(0, 500) } : {};
    if (meal === "snack") action = { type: "snack", time: effectiveWhen === "earlier" ? time : undefined, ...ate };
    else if (effectiveWhen === "soon") action = { type: "intend", meal };
    else action = { type: "eat", meal, time: effectiveWhen === "earlier" ? time : undefined, ...ate };
    void run(action).then((r) => {
      if (!r.ok) setError(r.error);
      else dialog.current?.close();
    });
  };

  if (!view.canLog) return null;

  return (
    <>
      <button type="button" onClick={open} className="-mr-2 flex min-h-12 items-center gap-1.5 rounded-[14px] px-2 text-base font-medium text-ink">
        <PlusIcon aria-hidden className="size-5" /> Log a meal
      </button>

      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        className="m-0 mt-auto w-full max-w-none rounded-t-[24px] border-t border-rule bg-paper p-0 text-ink backdrop:bg-[rgb(24_24_27/0.4)] sm:m-auto sm:max-w-md sm:rounded-[20px] sm:border"
      >
        <form onSubmit={submit} className="settle-in flex flex-col gap-6 px-5 pt-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center justify-between">
            <h2 id={titleId} className="font-serif text-2xl">
              Log a meal
            </h2>
            <button type="button" onClick={() => dialog.current?.close()} aria-label="Close" className="-mr-2 flex size-12 items-center justify-center rounded-full text-ink-soft">
              <XIcon aria-hidden className="size-6" />
            </button>
          </div>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-base text-ink-soft">Which meal?</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["breakfast", "lunch", "dinner", "snack"] as const).map((m) => {
                const st = m === "snack" ? null : view.meals.find((x) => x.meal === m)!;
                return (
                  <Choice key={m} name="meal" value={m} checked={meal === m} onChange={() => setMeal(m)} disabled={Boolean(st?.eaten)}>
                    {st?.eaten ? (
                      <span className="flex flex-col items-center leading-tight">
                        <span className="flex items-center gap-1">
                          <CheckIcon aria-hidden className="size-4" weight="bold" /> {LABEL[m]}
                        </span>
                        <span className="tnum text-[0.8125rem] text-ink-soft">Logged {st.eatenLabel}</span>
                      </span>
                    ) : (
                      LABEL[m]
                    )}
                  </Choice>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-base text-ink-soft">When?</legend>
            <div className="flex gap-2">
              <Choice fit name="when" value="now" checked={effectiveWhen === "now"} onChange={() => setWhen("now")}>
                Now
              </Choice>
              {meal !== "snack" ? (
                <Choice fit name="when" value="soon" checked={effectiveWhen === "soon"} onChange={() => setWhen("soon")} disabled={!canSoon}>
                  In ~{info?.leadMin ?? 30} min
                </Choice>
              ) : null}
              <Choice fit name="when" value="earlier" checked={effectiveWhen === "earlier"} onChange={() => setWhen("earlier")}>
                Custom time
              </Choice>
            </div>
            {effectiveWhen === "soon" && info?.preMealOpen ? (
              <p className="text-[0.9375rem] text-ink-soft">This also logs your Gaviscon now, and Bloom will nudge you when it&apos;s time to eat.</p>
            ) : null}
            {effectiveWhen === "earlier" ? (
              <label className="mt-1 flex flex-col gap-1.5 text-base text-ink-soft">
                What time?
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  required
                  className="tnum min-h-12 rounded-[16px] border border-rule bg-paper px-4 text-base text-ink"
                />
              </label>
            ) : null}
          </fieldset>

          {withFood && effectiveWhen !== "soon" ? (
            <div className="flex flex-col gap-2">
              <label htmlFor={foodId} className="text-base text-ink-soft">
                What did you eat? (optional)
              </label>
              <input
                id={foodId}
                value={food}
                onChange={(e) => setFood(e.target.value.slice(0, 500))}
                placeholder="Type it, or tap a recent one"
                autoComplete="off"
                className="min-h-12 rounded-[12px] border border-rule bg-card px-4 text-base text-ink placeholder:text-ink-soft"
              />
              {recentFoods.length ? (
                <ul aria-label="Recent foods" className="flex flex-wrap gap-2">
                  {recentFoods.slice(0, 6).map((f) => (
                    <li key={f} className="max-w-full">
                      <button
                        type="button"
                        onClick={() => setFood(f)}
                        aria-pressed={food === f}
                        className={`max-w-full truncate rounded-[12px] border px-3 py-2 text-left text-[0.875rem] transition-transform duration-150 active:scale-[0.97] ${food === f ? "border-transparent bg-accent-soft font-medium text-ribbon" : "border-rule bg-card text-ink"}`}
                      >
                        {f}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          ) : null}

          {error ? (
            <p role="alert" className="text-base text-ribbon">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={pending}
            className="flex min-h-[52px] w-full items-center justify-center gap-2.5 rounded-[14px] bg-ribbon-fill px-6 text-base font-semibold text-ribbon-fill-ink transition-[background-color,transform] duration-150 active:scale-[0.985] active:bg-ribbon-press disabled:opacity-70"
          >
            <ForkKnifeIcon aria-hidden className="size-6" />
            {effectiveWhen === "soon" ? `Eating ${LABEL[meal].toLowerCase()} soon` : `Log ${LABEL[meal].toLowerCase()}`}
          </button>
        </form>
      </dialog>
    </>
  );
}
