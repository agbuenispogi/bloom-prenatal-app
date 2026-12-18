import { notFound } from "next/navigation";
import { demoAllowed } from "@/lib/demo/allowed";
import { SUGAR_SCENARIOS, type SugarScenario } from "@/lib/demo/sugar";
import { DemoSugar } from "./demo-sugar";

// Development-only Sugar page with synthetic readings (no Supabase). 404 in production.
// ?s=empty|due|week|diary|calm  &role=caregiver
export default async function DevSugar({ searchParams }: PageProps<"/dev/sugar">) {
  if (!demoAllowed()) notFound();
  const p = await searchParams;
  const s = (typeof p.s === "string" && p.s in SUGAR_SCENARIOS ? p.s : "week") as SugarScenario;
  const v = p.v === "trends" || p.v === "log" ? p.v : "week";
  const role = p.role === "caregiver" ? "caregiver" : "patient";
  return <DemoSugar key={`${s}-${v}-${role}`} scenario={s} view={v} role={role} />;
}
