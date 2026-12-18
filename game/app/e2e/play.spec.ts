import { expect, test, type Page } from "@playwright/test";
import { brand } from "../src/brand/brand";
import { LEVEL_POINTS, rankBand } from "../src/lib/scoring";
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

/** Plays the 7 planned answers; slot 0 first gets one rejected guess so its report button exists. */
async function playRound(page: Page, rejectFirst = false) {
  await page.goto("/play");
  for (let slot = 0; slot < 7; slot++) {
    await expect(page.getByRole("heading", { name: brand.t.questionOf(slot + 1, 7) })).toBeVisible();
    const { typed, canonical } = E2E_PLAN[slot];
    if (rejectFirst && slot === 0) {
      await typeAnswer(page, "хлебушек");
      await expect(page.getByText(brand.t.rejected)).toBeVisible();
    }
    await typeAnswer(page, typed);
    if (typed !== canonical && typed.toLowerCase() !== canonical.toLowerCase()) {
      await expect(page.getByTestId("suggest")).toBeVisible();
      await answerBox(page).press("Enter");
    }
    await expect(page.getByTestId("scored-answer")).toHaveText(brand.t.yourAnswerIs(canonical));
    await page.getByRole("button", { name: slot === 6 ? brand.t.finish : brand.t.next }).click();
  }
  await expect(page.getByTestId("total")).toBeVisible();
}

test("results: rank, 7 bars, first-players text, reveal with gem first, report, rating, logbook", async ({ page }) => {
  await playRound(page, true);
  const expected = E2E_PLAN.reduce((sum, _, i) => sum + plannedPoints(i), 0);
  await expect(page.getByTestId("total")).toHaveText(String(expected));
  await expect(page.getByTestId("rank")).toContainText(brand.rankNames[rankBand(expected)]);
  await expect(page.getByTestId("round-bar")).toHaveCount(7);
  // Fewer than 50 finishers today: the "first players" text and no chart.
  await expect(page.getByTestId("first-players")).toContainText("(");
  await expect(page.getByTestId("score-chart")).toHaveCount(0);

  // Logbook: today counted once.
  await expect(page.getByTestId("logbook")).toContainText(brand.t.played);
  expect(await page.evaluate(() => Object.keys(JSON.parse(localStorage.getItem("history") ?? "{}")))).toEqual(["1"]);
  await expect(page.getByTestId("unlock").first()).toHaveAttribute("data-open", "0");

  // Reveal: the first question's list opens with the gem and its note.
  const first = page.getByTestId("reveal").first();
  await first.getByRole("button", { name: brand.t.showAllAnswers }).click();
  const gem = DEV_QUESTIONS[0].answers.find((a) => a.level === "gem")!;
  const top = first.getByTestId("accepted-list").locator("li").first();
  await expect(top).toContainText(gem.canonical);
  await expect(top).toHaveAttribute("data-level", "gem");
  await expect(top).toContainText(gem.gemNote!);

  // Report: only slot 0 had a rejected guess; one click posts it, then the thank-you.
  await expect(page.getByRole("button", { name: brand.t.reportAnswer })).toHaveCount(1);
  const report = page.waitForRequest((r) => r.url().endsWith("/api/report"));
  await page.getByRole("button", { name: brand.t.reportAnswer }).click();
  expect((await report).postDataJSON()).toMatchObject({ day: 1, slot: 0, typed: "хлебушек" });
  await expect(page.getByText(brand.t.reportSent)).toBeVisible();
  await expect(page.getByRole("button", { name: brand.t.reportAnswer })).toHaveCount(0);

  // Rating persists across a reload.
  await page.getByRole("button", { name: brand.t.rateStar(4) }).click();
  await expect(page.getByRole("button", { name: brand.t.rateStar(4) })).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(page.getByRole("button", { name: brand.t.rateStar(4) })).toHaveAttribute("aria-pressed", "true");

  // Suggest a question.
  await page.getByLabel(brand.t.suggestLabel).fill("Назовите реку");
  await page.getByRole("button", { name: brand.t.suggestSend }).click();
  await expect(page.getByText(brand.t.thanks).last()).toBeVisible();
});

test("share falls back to a selectable text box when share and clipboard both fail", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: () => Promise.reject(new Error("no")), configurable: true });
    Object.defineProperty(navigator, "clipboard", { value: { writeText: () => Promise.reject(new Error("no")) }, configurable: true });
  });
  await playRound(page);
  await page.getByRole("button", { name: brand.t.share }).click();
  const box = page.getByLabel(brand.t.shareBoxLabel);
  await expect(box).toHaveValue(new RegExp(`^${brand.name} #1\\n\\d+\\n\\n`));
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

test("practice results have no share button and leave the logbook alone", async ({ page }) => {
  await page.route("**/api/finish", (route) =>
    route.fulfill({ json: { total: 70, perQ: Array(7).fill(10), counted: true, stats: { n: 1, buckets: Array(20).fill(0), betterThan: null }, picks: [] } }),
  );
  await page.goto("/practice");
  await page.evaluate(() => {
    const run = { day: 0, runId: crypto.randomUUID(), slot: 6, phase: "scored", results: Array.from({ length: 7 }, (_, slot) => ({ slot, canonical: "Земля", level: "obvious", points: 10 })), receipts: Array(7).fill("r") };
    localStorage.setItem("run:0", JSON.stringify(run));
  });
  await page.reload();
  await page.getByRole("button", { name: brand.t.finish }).click();
  await expect(page.getByTestId("total")).toHaveText("70");
  await expect(page.getByRole("button", { name: brand.t.share })).toHaveCount(0);
  await expect(page.getByTestId("logbook")).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("history"))).toBeNull();
});

test("with 50+ finishers the chart replaces the first-players text and marks your bucket", async ({ page }) => {
  await page.route("**/api/finish", (route) =>
    route.fulfill({ json: { total: 100, perQ: [10, 10, 10, 10, 10, 10, 40], counted: true, stats: { n: 80, buckets: Array.from({ length: 20 }, (_, i) => i), betterThan: 42 }, picks: [] } }),
  );
  await seedRun(page, savedRun(1));
  await page.goto("/play");
  await page.getByRole("button", { name: brand.t.finish }).click();
  await expect(page.getByTestId("better-than")).toHaveText(brand.t.betterThan(42));
  await expect(page.getByTestId("score-chart").locator("li")).toHaveCount(20);
  await expect(page.locator("[data-you='1']")).toHaveCount(1);
  await expect(page.getByTestId("first-players")).toHaveCount(0);
});

test("a late /reveal response for an old level does not overwrite the new level's list", async ({ page }) => {
  const rows = (level: string, n: number) => Array.from({ length: n }, (_, i) => ({ canonical: `${level}-${i}`, level, note: null, count: 1 }));
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route("**/api/reveal?*", async (route) => {
    const level = new URL(route.request().url()).searchParams.get("level");
    if (level === "gem") return route.fulfill({ json: { answers: rows("gem", 1), total: 1 } });
    await held;
    return route.fulfill({ json: { answers: rows("obvious", 100), total: 250 } });
  });
  await page.route("**/api/finish", (route) =>
    route.fulfill({ json: { total: 70, perQ: Array(7).fill(10), counted: true, stats: { n: 1, buckets: Array(20).fill(0), betterThan: null }, picks: [] } }),
  );
  await seedRun(page, savedRun(1));
  await page.goto("/play");
  await page.getByRole("button", { name: brand.t.finish }).click();
  const first = page.getByTestId("reveal").first();
  await first.getByRole("button", { name: brand.t.showAllAnswers }).click(); // unfiltered request is held
  const select = first.getByLabel(brand.t.filterByLevel);
  await expect(select).toBeDisabled();
  await select.selectOption("gem", { force: true }); // switch level while the first request is still in flight
  await expect(first.getByTestId("accepted-list").locator("li")).toHaveCount(1);
  release();
  await page.waitForTimeout(500);
  await expect(first.getByTestId("accepted-list").locator("li")).toHaveCount(1);
  await expect(first.getByTestId("accepted-list")).toContainText("gem-0");
  await expect(first.getByRole("button", { name: brand.t.showMore })).toHaveCount(0);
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

// ---- error and recovery paths (mostly mocked, so they are fast) ----------------------------------------------

const DAY = 86_400_000;

function savedRun(day: number, over: Record<string, unknown> = {}) {
  return {
    day,
    runId: crypto.randomUUID(),
    slot: 6,
    phase: "scored",
    results: Array.from({ length: 7 }, (_, slot) => ({ slot, canonical: "Земля", level: "obvious", points: 10 })),
    receipts: Array.from({ length: 7 }, (_, i) => `receipt-${i}`),
    ...over,
  };
}

async function seedRun(page: Page, run: { day: number }) {
  await page.goto("/");
  await page.evaluate((r) => localStorage.setItem(`run:${r.day}`, JSON.stringify(r)), run);
}
const storedRun = (page: Page, day: number) => page.evaluate((d) => localStorage.getItem(`run:${d}`), day);

/** Pretends day 2 is today and day 1 ended `minutesAgo` minutes ago. */
async function mockDayTwo(page: Page, minutesAgo: number) {
  await page.route("**/api/day", (route) =>
    route.fulfill({ json: { day: 2, resetAt: Date.now() + DAY - minutesAgo * 60_000, now: Date.now() } }),
  );
  await page.route("**/api/open", (route) =>
    route.fulfill({ json: { text: "Тестовый вопрос", slot: 0, deadline: Date.now() + 28_000, openToken: "tok" } }),
  );
}

test("a 429 on a guess shows the rate-limit text and the box stays usable", async ({ page }) => {
  await page.goto("/play");
  let limited = true;
  await page.route("**/api/guess", (route) => {
    if (!limited) return route.continue();
    limited = false;
    return route.fulfill({ status: 429, json: { error: "rate_limited" } });
  });
  await typeAnswer(page, "Земля");
  await expect(page.getByText(brand.t.rateLimited)).toBeVisible();
  await expect(answerBox(page)).toBeEditable();
  await answerBox(page).press("Enter");
  await expect(page.getByTestId("scored-answer")).toHaveText(brand.t.yourAnswerIs("Земля"));
});

test("a network error on a guess shows the network text and the next try works", async ({ page }) => {
  await page.goto("/play");
  let fail = true;
  await page.route("**/api/guess", (route) => {
    if (!fail) return route.continue();
    fail = false;
    return route.abort();
  });
  await typeAnswer(page, "Земля");
  await expect(page.getByText(brand.t.networkError)).toBeVisible();
  await expect(answerBox(page)).toBeEditable();
  await answerBox(page).press("Enter");
  await expect(page.getByTestId("scored-answer")).toHaveText(brand.t.yourAnswerIs("Земля"));
});

test("the timeout send keeps retrying after network failures, offers a retry button and then scores", async ({ page }) => {
  // Shorten the clock: the deadline is 4 s away (the server still holds its own, longer one).
  await page.route("**/api/open", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    await route.fulfill({ response: res, json: { ...body, deadline: Date.now() + 4000 } });
  });
  let finalAttempts = 0;
  await page.route("**/api/guess", (route) => {
    if (route.request().postDataJSON().final && ++finalAttempts <= 6) return route.abort();
    return route.continue();
  });
  await page.goto("/play");
  await expect(answerBox(page)).toBeEditable({ timeout: 10_000 });
  await answerBox(page).fill("Марс");
  // Seven failed attempts is more than the old fixed limit of 5.
  await expect(page.getByRole("button", { name: brand.t.retry })).toBeVisible({ timeout: 15_000 });
  await page.getByRole("button", { name: brand.t.retry }).click();
  await expect(page.getByTestId("scored-answer")).toHaveText(brand.t.yourAnswerIs("Марс"), { timeout: 40_000 });
  expect(finalAttempts).toBeGreaterThan(5);
});

test("/finish 500 keeps the button working; the retry shows the total", async ({ page }) => {
  await seedRun(page, savedRun(1));
  let calls = 0;
  await page.route("**/api/finish", (route) => {
    if (++calls === 1) return route.fulfill({ status: 500, json: { error: "boom" } });
    return route.fulfill({ json: { total: 70, perQ: Array(7).fill(10), counted: true, stats: { n: 1, buckets: Array(20).fill(0), betterThan: null }, picks: [] } });
  });
  await page.goto("/play");
  await page.getByRole("button", { name: brand.t.finish }).click();
  await expect(page.getByText(brand.t.errorGeneric)).toBeVisible();
  await page.getByRole("button", { name: brand.t.finish }).click();
  await expect(page.getByTestId("total")).toHaveText("70");
});

test("/finish 409 on a stale previous-day run clears it and today's round can start", async ({ page }) => {
  await seedRun(page, savedRun(1));
  await mockDayTwo(page, 10); // inside the window, so the run is resumed
  await page.route("**/api/finish", (route) => route.fulfill({ status: 409, json: { error: "day_over" } }));
  await page.goto("/play");
  await page.getByRole("button", { name: brand.t.finish }).click();
  await expect(page.getByText(brand.t.dayOver)).toBeVisible();
  expect(await storedRun(page, 1)).toBeNull();
  await page.getByRole("button", { name: brand.t.play }).click();
  await expect(page.getByRole("heading", { name: brand.t.questionOf(1, 7) })).toBeVisible();
  await expect(page.getByTestId("question-text")).toHaveText("Тестовый вопрос");
});

test("a previous-day run left at the last question is dropped once its window has passed", async ({ page }) => {
  await seedRun(page, savedRun(1));
  await mockDayTwo(page, 45);
  await page.goto("/play");
  await expect(page.getByRole("heading", { name: brand.t.questionOf(1, 7) })).toBeVisible();
  await expect(page.getByTestId("question-text")).toHaveText("Тестовый вопрос");
  expect(await storedRun(page, 1)).toBeNull();
  expect(await storedRun(page, 2)).not.toBeNull();
});

test("/open 409 for a resumed previous-day run clears it and shows the day-over text", async ({ page }) => {
  await seedRun(page, savedRun(1, { slot: 2, phase: "preview", results: [], receipts: [] }));
  await mockDayTwo(page, 10);
  await page.route("**/api/open", (route) => route.fulfill({ status: 409, json: { error: "day_over" } }));
  await page.goto("/play");
  await expect(page.getByText(brand.t.dayOver)).toBeVisible();
  expect(await storedRun(page, 1)).toBeNull();
});

test("home footer links to the privacy page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: brand.t.gotIt }).click(); // first-visit how-to-play dialog
  await page.getByRole("link", { name: brand.t.privacyLink }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole("heading", { name: brand.t.privacy.title, level: 1 })).toBeVisible();
  await expect(page.getByTestId("privacy-operator")).toContainText("ЗАПОЛНИТЬ");
});

// ---- final fix wave ----------------------------------------------------------------------------------------

test("home shows the logbook from this device's history (streak, played, average, best)", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("history", JSON.stringify({ "0": 5, "1": 300 })));
  await page.reload();
  const book = page.getByTestId("logbook");
  await expect(book).toBeVisible();
  await expect(book).toContainText(brand.t.logbookTitle);
  await expect(book.locator("div", { hasText: brand.t.played }).first()).toContainText("1");
  await expect(book.locator("div", { hasText: brand.t.best }).first()).toContainText("300");
});

test("an unscheduled day shows the no-round text and does not keep retrying /open", async ({ page }) => {
  let opens = 0;
  await page.route("**/api/open", (route) => {
    opens++;
    return route.fulfill({ status: 404, json: { error: "not_scheduled" } });
  });
  await page.goto("/play");
  await expect(page.getByText(brand.t.noRoundToday)).toBeVisible();
  await page.waitForTimeout(5000);
  expect(opens).toBe(1);
});

test("the home countdown refetches /api/day at zero and moves on to the next round", async ({ page }) => {
  let calls = 0;
  await page.route("**/api/day", (route) => {
    calls++;
    const now = Date.now();
    return route.fulfill({
      json: calls === 1 ? { day: 1, resetAt: now + 1500, now } : { day: 2, resetAt: now + DAY, now },
    });
  });
  await page.goto("/");
  await expect(page.getByText(brand.t.roundNumber(1))).toBeVisible();
  await expect(page.getByText(brand.t.roundNumber(2))).toBeVisible({ timeout: 10_000 });
  expect(calls).toBeGreaterThanOrEqual(2);
});

test("a 4xx on the timeout send stops the automatic retries and leaves the manual button", async ({ page }) => {
  await page.route("**/api/open", async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    await route.fulfill({ response: res, json: { ...body, deadline: Date.now() + 4000 } });
  });
  let finals = 0;
  await page.route("**/api/guess", (route) => {
    if (route.request().postDataJSON().final) {
      finals++;
      return route.fulfill({ status: 400, json: { error: "bad_token" } });
    }
    return route.continue();
  });
  await page.goto("/play");
  await expect(answerBox(page)).toBeEditable({ timeout: 10_000 });
  await expect(page.getByRole("button", { name: brand.t.retry })).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(8000); // longer than the old retry backoff would have needed for several more attempts
  expect(finals).toBe(1);
});
