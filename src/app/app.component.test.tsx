import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { useStorageStatus } from "@/shared/store/storage-status.store";
import { LEVELS, STOCK_SIZE } from "@/sudoku/constants/sudoku.constants";
import { renderApp } from "@/test/app-test.utils";

describe("App", () => {
  it("opens on the home screen", async () => {
    await renderApp();
    expect(screen.getByRole("heading", { name: "Sudoblo" })).toBeInTheDocument();
  });

  it("fills the puzzle stock in the background", async () => {
    const { services } = await renderApp({ fullStock: false });
    await vi.waitFor(
      () => {
        for (const level of LEVELS) {
          expect(services.puzzles.stock.getState().stock[level]).toHaveLength(STOCK_SIZE);
        }
      },
      { timeout: 20_000 },
    );
  });

  it("tells the player when progress could not be saved, until dismissed", async () => {
    await renderApp();
    act(() => useStorageStatus.getState().reportSaveFailure());
    expect(screen.getByRole("alert")).toHaveTextContent("could not be saved");
    await userEvent.click(screen.getByRole("button", { name: "OK" }));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
