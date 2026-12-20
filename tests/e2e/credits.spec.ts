import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openGame } from "./game";

test("FLOW-13, A11Y-01, RESP-01: the credits page offers the source and licenses", async ({
  page,
}) => {
  await openGame(page, { botMoves: [] });
  const opened = page.context().waitForEvent("page");
  await page.getByRole("link", { name: /Credits and licenses/ }).click();
  const credits = await opened;

  await expect(credits).toHaveTitle("Credits and licenses · Spar");
  await expect(credits.getByRole("heading", { level: 1 })).toHaveText("Credits and licenses");
  for (const source of [
    "https://github.com/jstephensdev/spar",
    "https://github.com/nmrugg/stockfish.js/tree/v19.0.2",
  ]) {
    await expect(credits.locator(`a[href="${source}"]`)).toBeVisible();
  }
  expect((await new AxeBuilder({ page: credits }).analyze()).violations).toEqual([]);
  expect(
    await credits.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBe(true);

  // Every license text the page links to is really there.
  const texts = await credits.locator('a[href^="/licenses/"]').all();
  expect(texts).toHaveLength(3);
  for (const link of texts) {
    const response = await credits.request.get((await link.getAttribute("href"))!);
    expect(await response.text()).toMatch(/license|copyright/i);
    expect(response.headers()["content-type"]).toContain("text/plain");
  }

  // The libraries in the app share one file, each with its own notice.
  await expect(credits.getByRole("link", { name: "Third-party licenses" })).toBeVisible();
  const combined = await (await credits.request.get("/licenses/third-party.txt")).text();
  for (const name of [
    "chess.js",
    "react",
    "react-dom",
    "scheduler",
    "react-router",
    "cookie-es",
    "@remix-run/route-pattern",
    "workbox-core",
    "workbox-precaching",
    "workbox-routing",
    "workbox-strategies",
    "workbox-window",
  ]) {
    expect(combined).toContain(`=== ${name} ===`);
  }
  expect(combined).toContain("Jeff Hlywa");
  expect(combined).toContain("Meta Platforms");
});
