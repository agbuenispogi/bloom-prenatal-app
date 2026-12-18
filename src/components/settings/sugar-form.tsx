"use client";

import { useActionState } from "react";
import { Field, FormMessage, SubmitButton } from "@/components/form";
import type { SugarTargets } from "@/lib/data/settings";
import { Toggle } from "./settings-page";
import type { FormAction } from "./types";

export function SugarForm({ targets, save, viewer = "patient" }: { targets: SugarTargets; save: FormAction; viewer?: "patient" | "caregiver" }) {
  const [state, action] = useActionState(save, {});
  const your = viewer === "patient" ? "your" : "her";
  return (
    <form action={action} className="flex flex-col gap-6">
      <Toggle
        name="sugarEnabled"
        label="Blood sugar diary"
        defaultChecked={targets.enabled}
        hint="Shows the Sugar tab, the sugar check on Today and a reminder after meals. Turning it off keeps every reading."
      />
      <fieldset className="flex flex-col gap-4">
        <legend className="mb-1 text-base text-pretty text-ink-soft">Targets in mg/dL, from {your} OB.</legend>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Fasting, at or below" name="fastingMax" type="number" inputMode="numeric" min={40} max={300} defaultValue={targets.fastingMax} />
          <Field label="After meals, at or below" name="postMealMax" type="number" inputMode="numeric" min={40} max={400} defaultValue={targets.postMealMax} />
        </div>
        <Field
          label="A little above, up to"
          name="aboveBand"
          type="number"
          inputMode="numeric"
          min={1}
          max={200}
          defaultValue={targets.aboveBand}
          hint={`Readings up to this many mg/dL over the target show as "a little above"; more than that shows as "above".`}
        />
        <Field label="Low alert, below" name="lowAlert" type="number" inputMode="numeric" min={20} max={150} defaultValue={targets.lowAlert} hint={`Readings under this show "Follow ${your} OB's instructions".`} />
        <Field label="Check after a meal (minutes)" name="checkAfter" type="number" inputMode="numeric" min={15} max={240} defaultValue={targets.checkAfterMin} hint="When the sugar check reminder goes off, counted from when the meal was logged." />
      </fieldset>
      <p className="text-[0.875rem] text-pretty text-ink-soft">Bloom compares readings with these numbers and keeps them for {your} OB. It doesn&apos;t give medical advice.</p>
      <FormMessage state={state} />
      <SubmitButton>Save</SubmitButton>
    </form>
  );
}
