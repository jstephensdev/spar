import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { openGame, pickLevel } from "./game";

test("STORE-05, STORE-06, STORE-07, A11Y-01, RESP-01: games can be backed up and brought back", async ({
  page,
}) => {
  await openGame(page, { botMoves: [] });
  await page.getByRole("button", { name: "Resign", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Resign" }).click();
  await page.getByRole("link", { name: "Spar" }).click();
  await page.getByRole("link", { name: "Settings" }).click();

  const download = async (name: string) => {
    const waiting = page.waitForEvent("download");
    await page.getByRole("button", { name }).click();
    return (await waiting).path();
  };
  const backup = await download("Save a backup");
  expect(await readFile(await download("Download for other chess apps"), "utf8")).toContain(
    '[Event "Spar"]',
  );

  // As on a new device: the same browser, with nothing stored.
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        indexedDB.deleteDatabase("spar").onsuccess = resolve;
      }),
  );
  await page.reload();
  // A new device starts at Welcome.
  await pickLevel(page);
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByLabel("Restore a backup").setInputFiles(backup);

  await expect(page.getByText(/^Restored 1 game\. Your rating is now \d+/)).toBeInViewport({
    ratio: 1,
  });
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
