import { type RenderResult, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactElement } from "react";
import { describe, expect, it, vi } from "vitest";
import { CheckBoardModal } from "@/game/components/check-board-modal/check-board-modal.component";
import { EinkProvider } from "@/ui/index";

/** Renders inside the lib's provider, which hosts its modals. */
const renderInApp = (ui: ReactElement): RenderResult => render(<EinkProvider>{ui}</EinkProvider>);

describe("CheckBoardModal", () => {
  it.each([
    ["good", "Looks good so far."],
    ["bad", "Something is not right yet."],
  ] as const)("says the %s result", (result, text) => {
    renderInApp(<CheckBoardModal result={result} onClose={() => {}} />);
    expect(screen.getByRole("dialog", { name: "Check board" })).toHaveTextContent(text);
  });

  it("is closed without a result", () => {
    renderInApp(<CheckBoardModal result={null} onClose={() => {}} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it.each(["Continue", "Close"])("closes with %s", async (name) => {
    const onClose = vi.fn();
    renderInApp(<CheckBoardModal result="good" onClose={onClose} />);
    await userEvent.click(screen.getByRole("button", { name }));
    expect(onClose).toHaveBeenCalled();
  });
});
