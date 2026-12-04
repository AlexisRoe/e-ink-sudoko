import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { NumberPad } from "@/ui/candidates/number-pad/number-pad.component";

const remaining = [9, 8, 7, 6, 5, 4, 3, 2, 0];

describe("NumberPad", () => {
  it("shows each digit with how many are still missing, or done", () => {
    render(
      <NumberPad
        label="Numbers"
        remaining={remaining}
        selectedDigit={null}
        onDigitPress={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "1, 9 left" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "9, done" })).toHaveClass(
      "eink-number-pad__key--done",
    );
  });

  it("marks the selected digit as pressed", () => {
    render(
      <NumberPad label="Numbers" remaining={remaining} selectedDigit={4} onDigitPress={() => {}} />,
    );
    expect(screen.getByRole("button", { name: "4, 6 left" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("button", { name: "5, 5 left" })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("reports the tapped digit", async () => {
    const onDigitPress = vi.fn();
    render(
      <NumberPad
        label="Numbers"
        remaining={remaining}
        selectedDigit={null}
        onDigitPress={onDigitPress}
      />,
    );
    await userEvent.click(screen.getByRole("button", { name: "7, 3 left" }));
    expect(onDigitPress).toHaveBeenCalledWith(7);
  });

  it("can be disabled", () => {
    render(
      <NumberPad
        label="Numbers"
        remaining={remaining}
        selectedDigit={null}
        onDigitPress={() => {}}
        disabled
      />,
    );
    for (const key of screen.getAllByRole("button")) expect(key).toBeDisabled();
  });
});
