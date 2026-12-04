import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { renderApp } from "@/test/app-test.utils";

describe("How to play screen", () => {
  it("is reachable from Home and explains rules, app use and techniques with example boards", async () => {
    await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "How to play" }));
    for (const heading of ["The rules", "Using the app", "Tips and techniques"]) {
      expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
    }
    for (const term of [
      "Number first",
      "Cell first",
      "Notes",
      "Hints",
      "Show errors",
      "Menu",
      "The Daily",
    ]) {
      expect(screen.getByText(term)).toBeInTheDocument();
    }
    for (const tip of [
      "Scanning",
      "Naked single",
      "Hidden single",
      "Naked pair",
      "Pointing",
      "X-Wing (Expert)",
      "Never guess",
    ]) {
      expect(screen.getByText(tip)).toBeInTheDocument();
    }
    expect(screen.getByRole("table", { name: "Example puzzle" })).toBeInTheDocument();
    expect(screen.getByRole("table", { name: "Hidden single example" })).toBeInTheDocument();
  });

  it("returns home with Back", async () => {
    await renderApp();
    await userEvent.click(screen.getByRole("button", { name: "How to play" }));
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("heading", { name: "Sudoblo" })).toBeInTheDocument();
  });
});
