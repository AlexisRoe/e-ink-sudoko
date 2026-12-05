import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Screen } from "@/ui/candidates/screen/screen.component";

describe("Screen", () => {
  it("renders the page as main content with its title as the only top-level heading", () => {
    render(
      <Screen title="Settings">
        <p>Content</p>
      </Screen>,
    );
    const main = screen.getByRole("main");
    expect(main).toHaveClass("eink-screen");
    expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeInTheDocument();
    expect(main).toHaveTextContent("Content");
  });

  it("offers a Back button that calls onBack", async () => {
    const onBack = vi.fn();
    render(<Screen title="History" onBack={onBack} />);
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it("has no Back button without onBack", () => {
    render(<Screen title="Sudoblo" />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows a small line above the title, e.g. the date", () => {
    render(<Screen title="Sudoblo" kicker="Saturday, 5 December" />);
    const kicker = screen.getByText("Saturday, 5 December");
    expect(kicker).toHaveClass("eink-screen__kicker");
    // A header inside <main> is no banner landmark, so look it up through the kicker.
    expect(kicker.closest("header")).toContainElement(screen.getByRole("heading", { level: 1 }));
  });

  it("keeps the caller's class next to its own", () => {
    render(<Screen title="Home" className="eink-home" />);
    expect(screen.getByRole("main")).toHaveClass("eink-screen", "eink-home");
  });
});
