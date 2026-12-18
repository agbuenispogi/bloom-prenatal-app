"use client";

import { AlarmIcon, CheckIcon, MoonIcon, ForkKnifeIcon } from "@phosphor-icons/react/ssr";
import { useId, useState } from "react";
import type { DayAction, DayActionResult, NextUpView } from "@/lib/view/home";
import { Countdown } from "./countdown";
import { InkCheck } from "./marks";

type Panel = "none" | "snooze" | "skip" | "time";
type RunAction = (action: DayAction) => Promise<DayActionResult>;

export const INK_MS = 750;

function vibrate() {
  try {
    navigator.vibrate?.(12);
  } catch {
    // Not supported (iOS Safari): the inked check carries the feedback.
  }
}

function PrimaryButton({ children, onClick, disabled }: { children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[14px] bg-ribbon-fill px-5 text-base font-semibold text-ribbon-fill-ink transition-transform duration-150 active:scale-[0.98] disabled:opacity-70"
    >
      {children}
    </button>
  );
}

function QuietButton({ children, onClick, pressed, disabled, label }: { children: React.ReactNode; onClick: () => void; pressed?: boolean; disabled?: boolean; label?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      aria-label={label}
      disabled={disabled}
      className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-[14px] border border-cloth-rule bg-transparent px-4 text-base font-semibold text-cloth-ink transition-[background-color,transform] duration-150 active:scale-[0.98] active:bg-paper-sunk aria-pressed:bg-paper-sunk disabled:opacity-60"
    >
      {children}
    </button>
  );
}

// `inked` / `onInk` live in the parent so the inked check survives the new view arriving mid-animation.
export function NextUpCard({
  view,
  serverNow,
  canLog,
  role,
  run,
  inked,
  onInk,
  calendarHref,
}: {
  view: NextUpView;
  serverNow: string;
  canLog: boolean;
  role: "patient" | "caregiver";
  run: RunAction;
  inked: string | null;
  onInk: (label: string | null) => void;
  calendarHref?: string;
}) {
  const headingId = useId();
  const [panel, setPanel] = useState<Panel>("none");
  const [error, setError] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const pending = false;

  // Every action: optional ink moment, then the server (or demo) call. The card re-keys on the new next item.
  const act = (action: DayAction, inkLabel?: string) => {
    setError(null);
    if (inkLabel) {
      vibrate();
      onInk(inkLabel);
    }
    void run(action).then((result) => {
      if (!result.ok) {
        onInk(null);
        setError(result.error);
        return;
      }
      setPanel("none");
      setReason("");
    });
  };

  const ref = view.ruleId && view.occurrence ? { ruleId: view.ruleId, occurrence: view.occurrence } : null;
  const showBigTime = view.at && view.timeLabel && (view.kind === "take" || view.kind === "eat" || view.kind === "bedtime" || (view.kind === "prep_meal" && new Date(view.at) > new Date(serverNow)));

  let title = view.title;
  let sub: string | null = view.detail;
  if (view.kind === "take" && view.medName) {
    title = view.medName;
    sub = [view.doseLabel, view.why].filter(Boolean).join(", ");
  } else if (view.kind === "prep_meal") {
    sub = view.hasPreMealDose ? `Take ${view.medName} now, then eat in ${view.leadMin} min` : "Log it when you start eating";
  } else if (view.kind === "bedtime") {
    sub = `${view.medName} at bedtime, ${view.doseLabel}`;
  }

  return (
    <section
      aria-labelledby={headingId}
      aria-busy={pending}
      className="cloth settle-in relative flex flex-col overflow-hidden rounded-[20px] p-5 text-cloth-ink"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="mb-1 text-[0.875rem] font-medium text-ribbon">Next up</h2>
          <p id={headingId} className="font-serif text-[1.875rem] leading-[1.1] tracking-[-0.025em] text-balance">
            {title}
          </p>
          {sub ? <p className="mt-1.5 text-[0.9375rem] text-pretty text-cloth-soft">{sub}</p> : null}
        </div>
        {showBigTime ? (
          <div className="shrink-0 text-right">
            <p className="tnum text-[1.875rem] leading-[1.1] font-medium tracking-[-0.03em]">{view.timeLabel!.replace(/\s?[AP]M$/, "")}</p>
            <p className={`mt-1 text-[0.875rem] ${view.overdue ? "text-cloth-ink" : "text-cloth-soft"}`}>
              {view.timeLabel!.slice(-2)}, {view.estimated ? "about " : null}
              <Countdown at={view.at!} serverNow={serverNow} />
            </p>
          </div>
        ) : null}
      </div>

      {view.overdue ? <p className="mt-3 text-[0.9375rem] text-cloth-soft">Whenever you&apos;re ready. Late is still good.</p> : null}

      {inked ? (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 bg-card/90" role="status">
          <InkCheck className="h-16 w-24 text-ribbon" />
          <p className="settle-in font-serif text-xl">{inked}</p>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="mt-4 rounded-[12px] bg-paper-sunk px-4 py-3 text-base text-ink">
          {error}
        </p>
      ) : null}

      {!canLog ? (
        view.kind === "all_done" ? null : (
          <p className="mt-4 border-t border-cloth-rule pt-4 text-[0.9375rem] text-cloth-soft">
            {role === "caregiver" ? "She logs this one. You'll get the same reminder." : "Logging is turned off for this account."}
          </p>
        )
      ) : (
        <div className="mt-5 flex flex-col gap-2">
          {view.kind === "take" && ref ? (
            <>
              <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] gap-2">
                <PrimaryButton onClick={() => act({ type: "take", ...ref }, `${view.medName} logged`)} disabled={pending}>
                  <CheckIcon aria-hidden className="size-5" weight="bold" />
                  Done
                </PrimaryButton>
                <QuietButton onClick={() => setPanel(panel === "snooze" ? "none" : "snooze")} pressed={panel === "snooze"} disabled={pending} label="Snooze">
                  <AlarmIcon aria-hidden className="size-5" />
                </QuietButton>
                <QuietButton onClick={() => setPanel(panel === "skip" ? "none" : "skip")} pressed={panel === "skip"} disabled={pending}>
                  Skip
                </QuietButton>
              </div>
              {panel === "none" && calendarHref && view.at && new Date(view.at) > new Date(serverNow) ? (
                <a href={calendarHref} className="flex min-h-11 items-center justify-center text-[0.9375rem] text-cloth-soft underline">
                  Add an alarm to my calendar
                </a>
              ) : null}
              {panel === "snooze" ? (
                <fieldset className="mt-2 flex flex-col gap-2">
                  <legend className="mb-2 text-[0.875rem] font-medium text-cloth-soft">Remind me again in</legend>
                  <div className="flex gap-2">
                    {([10, 20, 30] as const).map((m) => (
                      <QuietButton key={m} onClick={() => act({ type: "snooze", ...ref, minutes: m })} disabled={pending}>
                        <span className="tnum">{m} min</span>
                      </QuietButton>
                    ))}
                  </div>
                  <button type="button" onClick={() => setPanel("none")} className="min-h-12 text-base text-cloth-soft underline">
                    Never mind
                  </button>
                </fieldset>
              ) : null}
              {panel === "skip" ? (
                <form
                  className="mt-2 flex flex-col gap-3"
                  onSubmit={(e) => {
                    e.preventDefault();
                    act({ type: "skip", ...ref, reason: reason || undefined });
                  }}
                >
                  <label className="flex flex-col gap-1.5 text-[0.875rem] font-medium text-cloth-soft">
                    Reason (optional)
                    <input
                      value={reason}
                      onChange={(e) => setReason(e.target.value)}
                      maxLength={200}
                      placeholder="e.g. felt nauseous"
                      className="min-h-12 rounded-[12px] border border-cloth-rule bg-paper px-4 text-base text-ink placeholder:text-ink-soft"
                    />
                  </label>
                  <div className="flex gap-2">
                    <QuietButton onClick={() => setPanel("none")}>Keep it</QuietButton>
                    <button type="submit" disabled={pending} className="flex min-h-[52px] flex-1 items-center justify-center rounded-[14px] bg-cloth-ink px-4 text-base font-semibold text-cloth">
                      Skip this dose
                    </button>
                  </div>
                </form>
              ) : null}
            </>
          ) : null}

          {view.kind === "prep_meal" && view.meal ? (
            <>
              {view.hasPreMealDose ? (
                <PrimaryButton onClick={() => act({ type: "intend", meal: view.meal! }, `${view.medName} logged`)} disabled={pending}>
                  <ForkKnifeIcon aria-hidden className="size-5" />
                  I&apos;m eating in ~{view.leadMin} min
                </PrimaryButton>
              ) : (
                <PrimaryButton onClick={() => act({ type: "eat", meal: view.meal! }, `${capitalize(view.meal!)} logged`)} disabled={pending}>
                  <ForkKnifeIcon aria-hidden className="size-5" />
                  Eating now
                </PrimaryButton>
              )}
              {panel === "time" ? (
                <fieldset>
                  <legend className="mb-2 text-[0.875rem] font-medium text-cloth-soft">I&apos;ll eat in</legend>
                  <div className="flex gap-2">
                    {[15, 45, 60].map((m) => (
                      <QuietButton key={m} onClick={() => act({ type: "intend", meal: view.meal!, minutes: m }, view.hasPreMealDose ? `${view.medName} logged` : undefined)} disabled={pending}>
                        <span className="tnum">{m} min</span>
                      </QuietButton>
                    ))}
                  </div>
                </fieldset>
              ) : (
                <div className="flex gap-2">
                  {view.hasPreMealDose ? <QuietButton onClick={() => setPanel("time")}>Other time</QuietButton> : null}
                  {view.canSkip ? (
                    <QuietButton onClick={() => act({ type: "skipBreakfast" })} disabled={pending}>
                      Skip {view.meal}
                    </QuietButton>
                  ) : null}
                </div>
              )}
            </>
          ) : null}

          {view.kind === "eat" && view.meal ? (
            <PrimaryButton onClick={() => act({ type: "eat", meal: view.meal! }, `Enjoy your ${view.meal}`)} disabled={pending}>
              <ForkKnifeIcon aria-hidden className="size-5" />
              Eating now
            </PrimaryButton>
          ) : null}

          {view.kind === "bedtime" ? (
            <>
              <PrimaryButton onClick={() => act({ type: "bed" })} disabled={pending}>
                <MoonIcon aria-hidden className="size-5" />
                Going to bed
              </PrimaryButton>
              <QuietButton onClick={() => act({ type: "snack" })} disabled={pending}>
                Having a snack first
              </QuietButton>
            </>
          ) : null}
        </div>
      )}
    </section>
  );
}

function capitalize(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
