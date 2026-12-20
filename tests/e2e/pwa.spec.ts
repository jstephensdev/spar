import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openGame, pickLevel, playMoves } from "./game";

// Elsewhere service workers are blocked, so that they don't answer for the tests.
test.use({ serviceWorkers: "allow" });

test("PWA-01: the manifest and icons make Spar installable", async ({ page, request }) => {
  await page.goto("/");
  const href = await page.locator('link[rel="manifest"]').getAttribute("href", { timeout: 5000 });
  const response = await request.get(href!);
  expect(response.headers()["content-type"]).toContain("application/manifest+json");
  const manifest = await response.json();

  expect(manifest).toMatchObject({
    name: "Spar",
    short_name: "Spar",
    display: "standalone",
    start_url: "/",
  });
  expect(manifest.theme_color).toMatch(/^#/);
  expect(manifest.background_color).toMatch(/^#/);

  // A PNG's width and height are at fixed places near its start.
  const size = async (src: string) => {
    const png = await (await request.get(src)).body();
    return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`;
  };
  type Icon = { src: string; sizes: string; purpose?: string };
  const icons: Icon[] = manifest.icons;
  for (const purpose of ["any", "maskable"]) {
    for (const sizes of ["192x192", "512x512"]) {
      const icon = icons.find((icon) => icon.sizes === sizes && icon.purpose === purpose);
      expect(icon, `${sizes} ${purpose}`).toBeDefined();
      expect(await size(icon!.src)).toBe(sizes);
    }
  }
  // iPhones take theirs from here.
  const apple = await page.locator('link[rel="apple-touch-icon"]').getAttribute("href");
  expect(await size(apple!)).toBe("180x180");
});

test("PWA-02, PWA-05: after one visit, Spar works with no connection", async ({
  page,
  context,
  browserName,
}) => {
  // Playwright can only take a service worker offline in Chromium.
  test.skip(browserName !== "chromium");
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);

  // With Stockfish itself.
  await openGame(page);
  expect(await page.evaluate(() => window.crossOriginIsolated)).toBe(true);
  await playMoves(page, "e2 e4");
  await expect(page.getByRole("status")).toContainText("Bot played", { timeout: 10_000 });

  await page.goto("/settings");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await page.goto("/credits.html");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Credits and licenses");
  await page.goto("/licenses/stockfish.txt");
  await expect(page.locator("body")).toContainText("GNU GENERAL PUBLIC LICENSE");
});

test("PWA-04, A11Y-01, RESP-01: the install suggestion fits, and stays dismissed", async ({
  page,
}) => {
  await page.goto("/");
  await pickLevel(page);
  await expect(page.getByRole("button", { name: "New game" })).toBeVisible();
  // Stands in for the browser's offer. An iPhone already has its suggestion.
  await page.evaluate(() =>
    window.dispatchEvent(new Event("beforeinstallprompt", { cancelable: true })),
  );
  const suggestion = page.getByRole("region", { name: "Install Spar" });

  await expect(suggestion).toBeInViewport({ ratio: 1 });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );

  await suggestion.getByRole("button", { name: "Don't show again" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "New game" })).toBeVisible();
  await expect(suggestion).toHaveCount(0);
});
