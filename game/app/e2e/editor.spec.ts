import { expect, test, type Page } from "@playwright/test";
import { brand } from "../src/brand/brand";
import { editorT } from "../src/brand/editor";

const PASSWORD = process.env.EDITOR_PASSWORD!;
const TITLE = `E2E вопрос ${Date.now()}`;

const draft = {
  version: 1,
  questions: [
    {
      text: TITLE,
      type: "category",
      answers: [
        { text: "Калифорния", level: "obvious" },
        { text: "Техас", level: "solid" },
        { text: "Айова", level: "rare" },
        { text: "Мэн", level: "deep" },
        { text: "Гавайи", level: "deep" }, // no note yet: the editor picks the gem
      ],
    },
  ],
};

async function login(page: Page) {
  await page.goto("/editor/login");
  await page.getByLabel(editorT.login.password).fill(PASSWORD);
  await page.getByRole("button", { name: editorT.login.submit }).click();
  await expect(page.getByRole("heading", { name: editorT.list.heading })).toBeVisible();
}

test("editor pages and API are closed without a login", async ({ page, request }) => {
  await page.goto("/editor");
  await expect(page).toHaveURL(/\/editor\/login$/);
  expect((await request.get("/api/editor/questions")).status()).toBe(401);
  await page.getByLabel(editorT.login.password).fill("wrong");
  await page.getByRole("button", { name: editorT.login.submit }).click();
  await expect(page.getByText(editorT.login.wrong)).toBeVisible();
});

test("import a draft, set the gem, test a guess, approve", async ({ page }) => {
  await login(page);

  await page.getByRole("link", { name: editorT.list.import }).click();
  await page.getByLabel(editorT.importPage.text).fill(JSON.stringify(draft));
  await page.getByRole("button", { name: editorT.importPage.submit }).click();
  await expect(page.getByTestId("import-created")).toHaveText(editorT.importPage.created(1));

  await page.getByRole("link", { name: editorT.importPage.back }).click();
  await page.getByRole("button", { name: editorT.list.status.draft }).click();
  await page.getByRole("link", { name: TITLE }).click();

  // Approving as imported fails: no gem yet.
  await page.getByRole("button", { name: editorT.question.approve }).click();
  await expect(page.getByTestId("approve-errors")).toContainText("gem");

  // Pick the gem for Гавайи and give it a note.
  const row = page.getByTestId("answer-row").filter({ has: page.locator('input[value="Гавайи"]') });
  await row.getByRole("button", { name: brand.levelNames.gem }).click();
  await page.getByLabel(editorT.question.gemNote).fill("Архипелаг");

  // Test a guess against the unsaved list: a typo is corrected, an exact form is exact.
  await page.getByLabel(editorT.test.placeholder).fill("Калифорня");
  await page.getByRole("button", { name: editorT.test.submit }).click();
  await expect(page.getByTestId("test-result")).toHaveText(editorT.test.correction("Калифорния", 10));
  await page.getByLabel(editorT.test.placeholder).fill("гавайи");
  await page.getByRole("button", { name: editorT.test.submit }).click();
  await expect(page.getByTestId("test-result")).toHaveText(editorT.test.exact("Гавайи", 100));

  await page.getByRole("button", { name: editorT.question.approve }).click();
  await expect(page.getByTestId("editor-message")).toHaveText(editorT.question.approved);
  await expect(page.getByRole("heading", { name: new RegExp(editorT.list.status.approved) })).toBeVisible();

  // The list now shows it under "approved".
  await page.getByRole("link", { name: editorT.question.back }).click();
  await page.getByRole("button", { name: editorT.list.status.approved }).click();
  await expect(page.getByRole("link", { name: TITLE })).toBeVisible();
});
