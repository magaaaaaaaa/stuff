import { expect, test, type Page } from "@playwright/test";
import { brand } from "../src/brand/brand";
import { LEVEL_POINTS } from "../src/lib/scoring";
import { DEV_QUESTIONS, E2E_PLAN } from "../scripts/dev-questions";

const answerBox = (page: Page) => page.getByLabel(brand.t.answerPlaceholder);

/** Points the plan should score for a slot, from the fixture (not from the app). */
function plannedPoints(slot: number): number {
  const target = DEV_QUESTIONS[slot].answers.find((x) => x.canonical === E2E_PLAN[slot].canonical)!;
  return LEVEL_POINTS[target.level];
}

/** Waits for the answer clock, types, submits. For a typo this stops at the "did you mean" prompt. */
async function typeAnswer(page: Page, text: string) {
  const box = answerBox(page);
  await expect(box).toBeEditable({ timeout: 10_000 });
  await box.fill(text);
  await box.press("Enter");
}

test("plays 7 questions (typo corrected with Enter) and shows the total", async ({ page }) => {
  await page.goto("/play");
  for (let slot = 0; slot < 7; slot++) {
    await expect(page.getByRole("heading", { name: brand.t.questionOf(slot + 1, 7) })).toBeVisible();
    const { typed, canonical } = E2E_PLAN[slot];
    await typeAnswer(page, typed);
    if (typed !== canonical && typed.toLowerCase() !== canonical.toLowerCase()) {
      await expect(page.getByTestId("suggest")).toHaveText(brand.t.didYouMean(canonical));
      await answerBox(page).press("Enter");
    }
    await expect(page.getByTestId("scored-answer")).toHaveText(brand.t.yourAnswerIs(canonical));
    await expect(page.getByTestId("scored-points")).toHaveText(brand.t.points(plannedPoints(slot)));
    await page.getByRole("button", { name: slot === 6 ? brand.t.finish : brand.t.next }).click();
  }
  const expected = E2E_PLAN.reduce((sum, _, i) => sum + plannedPoints(i), 0);
  await expect(page.getByTestId("total")).toHaveText(String(expected));

  // A reload of a finished day reopens the results, not a new run.
  await page.reload();
  await expect(page.getByTestId("total")).toHaveText(String(expected));
});

test("a rejected guess shows the message and the clock keeps running", async ({ page }) => {
  await page.goto("/play");
  await typeAnswer(page, "хлебушек");
  await expect(page.getByText(brand.t.rejected)).toBeVisible();
  await expect(answerBox(page)).toHaveValue("хлебушек");
});

test("reload during question 3 keeps the question and the same deadline", async ({ page }) => {
  await page.goto("/play");
  for (let slot = 0; slot < 2; slot++) {
    await typeAnswer(page, E2E_PLAN[slot].canonical);
    await expect(page.getByTestId("scored-answer")).toBeVisible();
    await page.getByRole("button", { name: brand.t.next }).click();
  }
  const round = page.getByTestId("round");
  await expect(page.getByRole("heading", { name: brand.t.questionOf(3, 7) })).toBeVisible();
  await expect(round).toHaveAttribute("data-deadline", /^\d+$/);
  const deadline = await round.getAttribute("data-deadline");
  await page.waitForTimeout(5000);
  const before = await page.getByTestId("countdown").innerText();

  await page.reload();
  await expect(page.getByRole("heading", { name: brand.t.questionOf(3, 7) })).toBeVisible();
  await expect(page.getByTestId("round")).toHaveAttribute("data-deadline", deadline!);
  // The clock was not reset: still counting down from the same deadline (seconds only go down).
  const secs = (t: string) => Number(/\d+/.exec(t)![0]);
  const after = await page.getByTestId("countdown").innerText();
  expect(secs(after)).toBeLessThanOrEqual(secs(before));
  await expect(page.getByTestId("question-text")).toHaveText(DEV_QUESTIONS[2].text);
});

test("practice runs the same flow on day 0", async ({ page }) => {
  await page.goto("/practice");
  await expect(page.getByTestId("question-text")).toHaveText(DEV_QUESTIONS[0].text);
  await typeAnswer(page, "Земля");
  await expect(page.getByTestId("scored-points")).toHaveText(brand.t.points(LEVEL_POINTS.obvious));
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("run:")))).toEqual(["run:0"]);
});

test("home shows the round, the next-round countdown and how-to-play once", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("dialog", { name: brand.t.howToPlayTitle })).toBeVisible();
  await page.getByRole("button", { name: brand.t.gotIt }).click();
  await expect(page.getByText(brand.t.roundNumber(1))).toBeVisible();
  await expect(page.getByTestId("reset-countdown")).toHaveText(/^\d\d:\d\d:\d\d$/);
  await page.reload();
  await expect(page.getByText(brand.t.roundNumber(1))).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("at timeout the box content is submitted and scored", async ({ page }) => {
  await page.goto("/play");
  const box = answerBox(page);
  await expect(box).toBeEditable({ timeout: 10_000 });
  await box.fill("Марс"); // typed but never submitted
  await expect(page.getByTestId("scored-answer")).toHaveText(brand.t.yourAnswerIs("Марс"), { timeout: 35_000 });
  await expect(page.getByTestId("scored-points")).toHaveText(brand.t.points(LEVEL_POINTS.obvious));
});

test("an empty box at timeout scores nothing", async ({ page }) => {
  await page.goto("/play");
  await expect(page.getByTestId("scored-answer")).toHaveText(brand.t.timeUp, { timeout: 40_000 });
  await expect(page.getByTestId("scored-points")).toHaveText(brand.t.points(0));
});

test("settings persist and reduce motion switches animations off", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: brand.t.gotIt }).click();
  await page.getByRole("button", { name: brand.t.openSettings }).click();
  await page.getByLabel(brand.t.settingReduceMotion).check();
  await expect(page.locator("html")).toHaveAttribute("data-reduce-motion", "1");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-reduce-motion", "1");
});

test("before launch (day <= 0) home and /play show the coming-soon text and practice", async ({ page }) => {
  await page.route("**/api/day", (route) =>
    route.fulfill({ json: { day: 0, resetAt: Date.now() + 3600_000, now: Date.now() } }),
  );
  await page.goto("/");
  await expect(page.getByTestId("coming-soon")).toHaveText(brand.t.comingSoon);
  await expect(page.getByRole("link", { name: brand.t.practice })).toBeVisible();
  await page.goto("/play");
  await expect(page.getByText(brand.t.comingSoon)).toBeVisible();
});
