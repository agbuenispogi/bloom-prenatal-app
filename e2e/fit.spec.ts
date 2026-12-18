import { expect, test } from "@playwright/test";

// Nothing may be wider than an iPhone 16 screen. Checks every element's box (not just the page's scroll width),
// because a clipped wrapper can hide content that is cut off on the right.
const ROUTES = [
  "/dev/home?s=caltrate", "/dev/home?s=morning", "/dev/home?s=night", "/dev/home?s=anmum", "/dev/home?s=anytime", "/dev/home?s=overdue",
  "/dev/history", "/dev/history/2026-10-16", "/dev/settings", "/dev/settings/medications", "/dev/settings/shifts",
  "/dev/settings/notifications", "/dev/settings/pregnancy", "/dev/settings/household", "/dev/onboarding", "/login", "/signup",
  "/dev/home?s=sugar-due", "/dev/sugar?s=week", "/dev/sugar?s=week&v=trends", "/dev/sugar?s=week&v=log", "/dev/sugar?s=empty",
];

for (const path of ROUTES) {
  test(`${path} fits an iPhone 16 screen`, async ({ page }) => {
    await page.setViewportSize({ width: 393, height: 852 });
    await page.goto(path, { waitUntil: "networkidle" });
    const outside = await page.evaluate(() => {
      const W = document.documentElement.clientWidth;
      const out: string[] = [];
      for (const el of document.querySelectorAll<HTMLElement>("body *")) {
        const r = el.getBoundingClientRect();
        if (r.width <= 1 || r.height <= 1) continue; // sr-only and empty boxes
        if (el.closest("[data-nextjs-toast], nextjs-portal")) continue; // dev overlay
        if (r.right > W + 1 || r.left < -1) out.push(`${el.tagName.toLowerCase()} [${Math.round(r.left)}..${Math.round(r.right)}] ${(el.textContent ?? "").trim().slice(0, 40)}`);
      }
      return out.slice(0, 5);
    });
    expect(outside).toEqual([]);
  });
}
