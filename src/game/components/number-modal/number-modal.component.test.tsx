import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  NumberModal,
  type NumberModalProps,
} from "@/game/components/number-modal/number-modal.component";
import { EinkProvider } from "@/ui/index";

/** Every digit still missing at least once. */
const NONE_DONE = [9, 8, 7, 6, 5, 4, 3, 2, 1];
/** 3 and 9 are complete on the board. */
const SOME_DONE = [4, 2, 0, 1, 5, 3, 6, 2, 0];
const ALL_DONE = [0, 0, 0, 0, 0, 0, 0, 0, 0];

function renderModal(props: Partial<NumberModalProps> = {}) {
  const handlers = { onChoose: vi.fn(), onErase: vi.fn(), onClose: vi.fn() };
  render(
    <EinkProvider>
      <NumberModal cell={2} notesMode={false} remaining={SOME_DONE} {...handlers} {...props} />
    </EinkProvider>,
  );
  const dialog = screen.getByRole("dialog");
  const digit = (d: number) => within(dialog).getByRole("button", { name: String(d) });
  return { ...handlers, dialog, digit };
}

describe("NumberModal", () => {
  it("names the dialog after the cell it is open for", () => {
    renderModal({ cell: 11 });
    expect(screen.getByRole("dialog", { name: "Number for row 2, column 3" })).toBeInTheDocument();
  });

  it("is closed while no cell is chosen", () => {
    render(
      <EinkProvider>
        <NumberModal
          cell={null}
          notesMode={false}
          remaining={NONE_DONE}
          onChoose={() => {}}
          onErase={() => {}}
          onClose={() => {}}
        />
      </EinkProvider>,
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("disables the digits that are complete on the board and keeps the others enabled", () => {
    const { digit } = renderModal({ remaining: SOME_DONE });
    expect(digit(3)).toBeDisabled();
    expect(digit(9)).toBeDisabled();
    for (const d of [1, 2, 4, 5, 6, 7, 8]) expect(digit(d)).toBeEnabled();
  });

  it("draws a complete digit in black and white (hatched), never grey, for e-ink", () => {
    const { digit } = renderModal({ remaining: SOME_DONE });
    expect(digit(9)).toHaveClass("eink-button--mono");
  });

  it("reports the chosen digit when it can still be added", async () => {
    const { digit, onChoose } = renderModal({ remaining: SOME_DONE });
    await userEvent.click(digit(4));
    expect(onChoose).toHaveBeenCalledExactlyOnceWith(4);
  });

  it("does not report a complete digit when it is tapped", async () => {
    const { digit, onChoose, onClose } = renderModal({ remaining: SOME_DONE });
    await userEvent.click(digit(9));
    expect(onChoose).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("disables complete digits in notes mode too", () => {
    renderModal({ notesMode: true, remaining: SOME_DONE });
    const dialog = screen.getByRole("dialog", { name: "Note for row 1, column 3" });
    expect(within(dialog).getByRole("button", { name: "3" })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: "4" })).toBeEnabled();
  });

  it("keeps Erase and Close usable when every digit is complete", async () => {
    const { dialog, onErase } = renderModal({ remaining: ALL_DONE });
    const erase = within(dialog).getByRole("button", { name: "Erase" });
    expect(erase).toBeEnabled();
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeEnabled();
    await userEvent.click(erase);
    expect(onErase).toHaveBeenCalledOnce();
  });

  it.each([
    { case: "no digit complete", remaining: NONE_DONE, disabled: [] },
    { case: "every digit complete", remaining: ALL_DONE, disabled: [1, 2, 3, 4, 5, 6, 7, 8, 9] },
    { case: "only the boundary digit 1", remaining: [0, 1, 1, 1, 1, 1, 1, 1, 1], disabled: [1] },
    { case: "only the boundary digit 9", remaining: [1, 1, 1, 1, 1, 1, 1, 1, 0], disabled: [9] },
    {
      case: "a short list (missing as complete)",
      remaining: [1, 1, 1],
      disabled: [4, 5, 6, 7, 8, 9],
    },
    {
      case: "an empty list (missing as complete)",
      remaining: [],
      disabled: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    },
  ])("disables exactly the complete digits with $case", ({ remaining, disabled }) => {
    const { digit } = renderModal({ remaining });
    for (let d = 1; d <= 9; d++) {
      if (disabled.includes(d)) expect(digit(d)).toBeDisabled();
      else expect(digit(d)).toBeEnabled();
    }
  });
});
