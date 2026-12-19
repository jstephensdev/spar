import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { App } from "../../../src/app/App";

test("FLOW-13: a credits and licenses link opens in a new tab, keeping the game", () => {
  // White moves first, so no engine is needed.
  vi.spyOn(Math, "random").mockReturnValue(0);
  render(<App />);

  const link = screen.getByRole("link", { name: "Credits and licenses (opens in a new tab)" });
  expect(link).toHaveAttribute("href", "/credits.html");
  expect(link).toHaveAttribute("target", "_blank");
  vi.restoreAllMocks();
});
