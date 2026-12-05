import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { FinishPanel } from "@/game/components/finish-panel/finish-panel.component";
import { makeCompletedGame } from "@/game/fixtures/game.fixtures";

function renderPanel(props: { newBest?: boolean; preparing?: boolean } = {}) {
  const onNewGame = vi.fn();
  const onHome = vi.fn();
  render(
    <FinishPanel
      game={makeCompletedGame({ level: "expert", elapsedMs: 125_000, hintsUsed: 2, mistakes: 3 })}
      newBest={props.newBest ?? false}
      preparing={props.preparing ?? false}
      onNewGame={onNewGame}
      onHome={onHome}
    />,
  );
  return { onNewGame, onHome, panel: screen.getByRole("region", { name: "Well done!" }) };
}

describe("FinishPanel", () => {
  it("congratulates the player and shows level, time, hints used and mistakes", () => {
    const { panel } = renderPanel();
    expect(panel).toHaveTextContent("You solved the puzzle.");
    expect(panel).toHaveTextContent("Expert");
    expect(panel).toHaveTextContent("2:05");
    expect(panel).toHaveTextContent("Hints used2");
    expect(panel).toHaveTextContent("Mistakes3");
  });

  it.each([
    [true, true],
    [false, false],
  ])("mentions a new best time only when there is one (newBest %s)", (newBest, shown) => {
    const { panel } = renderPanel({ newBest });
    if (shown) expect(panel).toHaveTextContent("New best time");
    else expect(panel).not.toHaveTextContent("New best time");
  });

  it("starts a new game or goes home", async () => {
    const { onNewGame, onHome } = renderPanel();
    await userEvent.click(screen.getByRole("button", { name: "New game" }));
    await userEvent.click(screen.getByRole("button", { name: "Home" }));
    expect(onNewGame).toHaveBeenCalledOnce();
    expect(onHome).toHaveBeenCalledOnce();
  });

  it("disables New game while a new puzzle is being prepared", () => {
    renderPanel({ preparing: true });
    expect(screen.getByText("Preparing a new puzzle…")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New game" })).toBeDisabled();
  });
});
