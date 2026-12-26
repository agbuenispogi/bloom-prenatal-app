import { expect, test, type Page } from "@playwright/test";

// The blood sugar diary on the dev demos (synthetic data; 17-18 Dec are her real paper diary).

const toast = (page: Page) => page.locator("[aria-live=polite]").filter({ hasText: /Saved|Undo|deleted|updated/ });

test("a reading takes 3 taps from Today, and Undo takes it back", async ({ page }) => {
  await page.goto("/dev/home?s=sugar-due", { waitUntil: "networkidle" });
  const row = page.getByRole("region", { name: "Sugar check" });
  await expect(row).toContainText("After lunch, due 1:31 PM");

  await page.getByRole("button", { name: "Log blood sugar" }).click(); // tap 1
  const sheet = page.getByRole("dialog", { name: "Log blood sugar" });
  await expect(sheet.getByRole("radio", { name: "After lunch" })).toBeChecked();
  await expect(sheet.getByLabel("Blood sugar")).toBeFocused();
  await page.keyboard.type("132"); // the number pad, not a tap on the screen
  await expect(sheet).toContainText("Within your target");
  await expect(sheet).toContainText("Target: at or below 140 mg/dL");
  await sheet.getByRole("button", { name: "Save reading" }).click(); // tap 2

  await expect(sheet).toBeHidden();
  await expect(toast(page)).toContainText("Saved 132 after lunch");
  await expect(row).toContainText("132");
  await expect(row).toContainText("Within your target");

  await page.getByRole("button", { name: "Undo" }).click(); // optional tap 3
  await expect(row).toContainText("After lunch, due 1:31 PM");
});

test("status is said in words, and a low reading points to her OB", async ({ page }) => {
  await page.goto("/dev/home?s=sugar-due", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Log blood sugar" }).click();
  const sheet = page.getByRole("dialog", { name: "Log blood sugar" });
  for (const [n, words] of [["146", "A little above your target"], ["205", "Above your target"], ["55", "Below your low alert"]] as const) {
    await sheet.getByLabel("Blood sugar").fill(n);
    await expect(sheet).toContainText(words);
  }
  await expect(sheet).toContainText("Follow your OB's instructions.");
  await sheet.getByLabel("Blood sugar").fill("9");
  await sheet.getByRole("button", { name: "Save reading" }).click();
  await expect(sheet.getByRole("alert")).toHaveText("Enter a number between 20 and 600.");
});

test("logging a meal with food is optional and one tap without it", async ({ page }) => {
  await page.goto("/dev/home?s=sugar-due", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Log a meal" }).click();
  const sheet = page.getByRole("dialog", { name: "Log a meal" });
  await sheet.getByRole("list", { name: "Recent foods" }).getByRole("button", { name: "Fried bangus, white rice, water" }).click();
  await expect(sheet.getByLabel("What did you eat? (optional)")).toHaveValue("Fried bangus, white rice, water");
  await sheet.getByRole("button", { name: "Log dinner" }).click();
  await expect(sheet).toBeHidden();
  await expect(page.getByText("Dinner logged")).toBeVisible();
});

test("the week fits 375px and every cell says its status without colour", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/dev/sugar?s=week", { waitUntil: "networkidle" });
  await expect(page.getByText("Lunch ran highest this week")).toBeVisible();
  const table = page.getByRole("table");
  await expect(table.getByRole("rowheader")).toHaveCount(7);
  await expect(table.getByRole("button", { name: "Thu 17, Lunch: 205 mg/dL, above your target" })).toBeVisible();
  await expect(table.getByRole("button", { name: "Fri 18, Fasting: 77 mg/dL, within your target" })).toBeVisible();
  await expect(table.getByRole("button", { name: "Fri 18, Breakfast: 146 mg/dL, a little above your target" })).toBeVisible();
  await expect(table.getByRole("button", { name: "Thu 17, Breakfast: no reading, meal logged" })).toBeVisible();
  const box = await table.boundingBox();
  expect(box!.x + box!.width).toBeLessThanOrEqual(375);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);

  await table.getByRole("button", { name: /^Thu 17, Lunch/ }).click();
  const cell = page.getByRole("dialog", { name: "After lunch" });
  await expect(cell).toContainText("205 mg/dL");
  await expect(cell).toContainText("Chicken, rice, fries, BamYan, water");
});

test("her paper diary: Week and Trends name after lunch as the highest (205)", async ({ page }) => {
  await page.goto("/dev/sugar?s=diary", { waitUntil: "networkidle" });
  await expect(page.getByText("Lunch ran highest this week (avg 205)")).toBeVisible();
  await page.getByRole("radio", { name: "Trends" }).click();
  await expect(page.getByText("Trends get clearer after a week of readings. 2 days so far.")).toBeVisible();
  const byCheck = page.getByRole("region", { name: "By check" });
  await expect(byCheck.getByRole("listitem").filter({ hasText: "After lunch" })).toContainText("avg 205");
  const over = page.getByRole("region", { name: "Over target" }).getByRole("listitem");
  await expect(over).toHaveCount(2);
  await expect(over.first()).toContainText("205 mg/dL after lunch");
  await expect(over.first()).toContainText("Lunch at 1:56 PM: Chicken, rice, fries, BamYan, water");
  await expect(over.nth(1)).toContainText("146 mg/dL after breakfast");
  await expect(page.getByRole("img", { name: /Thu 17 December, 2:56 PM, after lunch: 205 mg\/dL, above your target/ })).toBeAttached();
});

test("the log: the 1:20 AM snack sits on 17 December, and a reading can be edited and deleted", async ({ page }) => {
  await page.goto("/dev/sugar?s=diary&v=log", { waitUntil: "networkidle" });
  const thu = page.getByRole("region", { name: "Thu 17 December" });
  await expect(thu).toContainText("Snack 1:20 AM");
  await expect(thu).toContainText("Lemon Puff biscuit (2 pcs), water");

  await page.getByRole("button", { name: "Edit 146 after breakfast" }).click();
  const sheet = page.getByRole("dialog", { name: "Edit reading" });
  await sheet.getByLabel("Blood sugar").fill("136");
  await sheet.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("button", { name: "Edit 136 after breakfast" })).toBeVisible();

  await page.getByRole("button", { name: "Delete 136 after breakfast" }).click();
  const confirm = page.getByRole("dialog", { name: "Delete this reading?" });
  await confirm.getByRole("button", { name: "Keep it" }).click();
  await expect(page.getByRole("button", { name: "Delete 136 after breakfast" })).toBeVisible();
  await page.getByRole("button", { name: "Delete 136 after breakfast" }).click();
  await confirm.getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("button", { name: "Delete 136 after breakfast" })).toHaveCount(0);
});

test("first run shows the empty-state card; the caregiver can read but not log", async ({ page }) => {
  await page.goto("/dev/sugar?s=empty", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { name: "Your sugar diary" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Log first reading" })).toBeVisible();
  await page.goto("/dev/sugar?s=week&role=caregiver", { waitUntil: "networkidle" });
  await expect(page.getByRole("button", { name: "Log reading" })).toHaveCount(0);
  await expect(page.getByText("Blood sugar and food, for her OB.")).toBeVisible();
});

test("the Sugar tab sits between History and Settings", async ({ page }) => {
  await page.goto("/dev/sugar?s=week", { waitUntil: "networkidle" });
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link")).toHaveText(["Today", "History", "Sugar", "Settings"]);
});

test("Today shows the daily sugar summary, to her and to her caregiver", async ({ page }) => {
  for (const role of ["patient", "caregiver"]) {
    await page.goto(`/dev/home?s=sugar-due&role=${role}`, { waitUntil: "networkidle" });
    const card = page.getByRole("region", { name: "Your daily sugar summary" });
    await expect(card).toContainText("1 of 2 checks within target. Highest: 205 after lunch.");
    await expect(card).toContainText("Go easy on these");
    await expect(card).toContainText("Check with your OB before changing your diet.");
  }
});
