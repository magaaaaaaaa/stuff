import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { brand } from "../src/brand/brand";
import { E2E_PLAN } from "../scripts/dev-questions";

// Regenerates game/docs/screenshots/*.png:  SCREENSHOTS=1 npx playwright test e2e/screenshots.spec.ts
test.skip(!process.env.SCREENSHOTS, "set SCREENSHOTS=1 to regenerate the README screenshots");
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

const OUT = path.resolve(__dirname, "../../docs/screenshots");

async function typeAnswer(page: Page, text: string) {
  const box = page.getByLabel(brand.t.answerPlaceholder);
  await expect(box).toBeEditable({ timeout: 10_000 });
  await box.fill(text);
  return box;
}

test("question mid-round and the results screen", async ({ page }) => {
  await page.goto("/play");
  for (let slot = 0; slot < 7; slot++) {
    await expect(page.getByRole("heading", { name: brand.t.questionOf(slot + 1, 7) })).toBeVisible();
    const { typed, canonical } = E2E_PLAN[slot];
    const box = await typeAnswer(page, typed);
    if (slot === 3) await page.screenshot({ path: path.join(OUT, "question.png") });
    await box.press("Enter");
    if (typed !== canonical && typed.toLowerCase() !== canonical.toLowerCase()) {
      await expect(page.getByTestId("suggest")).toBeVisible();
      await box.press("Enter");
    }
    await expect(page.getByTestId("scored-answer")).toHaveText(brand.t.yourAnswerIs(canonical));
    await page.getByRole("button", { name: slot === 6 ? brand.t.finish : brand.t.next }).click();
  }
  await expect(page.getByTestId("total")).toBeVisible();
  await page.screenshot({ path: path.join(OUT, "results.png"), fullPage: true });
});
