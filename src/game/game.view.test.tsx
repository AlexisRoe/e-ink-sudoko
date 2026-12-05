import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { makeCompletedGame, makeGame, TEST_NOW } from "@/game/fixtures/game.fixtures";
import { placeNumber } from "@/game/services/game.service";
import type { GameRecord } from "@/game/types/game.types";
import { useNavigation } from "@/shared/store/navigation.store";
import { HINTS_PER_GAME } from "@/sudoku/constants/sudoku.constants";
import { CLASSIC_PUZZLE, CLASSIC_SOLUTION } from "@/sudoku/fixtures/sudoku.fixtures";
import {
  createTestServices,
  flushWrites,
  type RenderAppOptions,
  renderApp,
} from "@/test/app-test.utils";

/** The cell button at 1-based row and column. */
const cell = (row: number, col: number) =>
  screen.getByRole("button", { name: new RegExp(`^Row ${row}, column ${col},`) });
const key = (digit: number) =>
  within(screen.getByRole("group", { name: "Numbers" })).getByRole("button", {
    name: new RegExp(`^${digit},`),
  });
const tool = (name: string | RegExp) => screen.getByRole("button", { name });

/** Row 1, column 3 is empty in the classic puzzle; its solution is 4. */
const EMPTY = { row: 1, col: 3, index: 2, solution: 4, wrong: 9 };

async function openGame(game: GameRecord = makeGame(), options: RenderAppOptions = {}) {
  const result = await renderApp({ ...options, games: [game, ...(options.games ?? [])] });
  useNavigation.getState().navigate({ name: "game", gameId: game.id });
  await screen.findByRole("grid", { name: "Puzzle" });
  const stored = () => result.services.games.getState().games[game.id] as GameRecord;
  return { ...result, stored };
}

describe("Game screen layout", () => {
  it("shows level, menu, board, number row and tools, and no timer", async () => {
    await openGame(makeGame({ level: "medium", elapsedMs: 754_000 }));
    expect(screen.getByText("Medium")).toBeInTheDocument();
    expect(tool("Menu")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /^Row \d, column \d,/ })).toHaveLength(81);
    expect(
      within(screen.getByRole("group", { name: "Numbers" })).getAllByRole("button"),
    ).toHaveLength(9);
    for (const name of ["Undo", "Redo", "Erase", "Notes", `Hint ${HINTS_PER_GAME}`]) {
      expect(tool(name)).toBeInTheDocument();
    }
    expect(screen.queryByText(/12:34|\d+:\d\d/)).not.toBeInTheDocument();
  });

  it("shows how many of each number are missing and marks done numbers", async () => {
    const fives = [...CLASSIC_PUZZLE].filter((c) => c === "5").length;
    await openGame();
    expect(key(5)).toHaveAccessibleName(`5, ${9 - fives} left`);
  });
});

describe("Number-first input", () => {
  it("places the selected number in each tapped cell and clears it on a second tap", async () => {
    const { stored } = await openGame();
    await userEvent.click(key(4));
    expect(key(4)).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    expect(cell(EMPTY.row, EMPTY.col)).toHaveAccessibleName(/^Row 1, column 3, 4/);
    expect(stored().board.charAt(EMPTY.index)).toBe("4");
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    expect(cell(EMPTY.row, EMPTY.col)).toHaveAccessibleName(/^Row 1, column 3, empty/);
  });

  it("deselects the number when it is tapped again", async () => {
    await openGame();
    await userEvent.click(key(4));
    await userEvent.click(key(4));
    expect(key(4)).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    expect(screen.getByRole("dialog", { name: "Number for row 1, column 3" })).toBeInTheDocument();
  });
});

describe("Cell-first input", () => {
  it("opens the number modal for an empty cell and places the chosen number", async () => {
    const { stored } = await openGame();
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    const dialog = screen.getByRole("dialog", { name: "Number for row 1, column 3" });
    await userEvent.click(within(dialog).getByRole("button", { name: "4" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(stored().board.charAt(EMPTY.index)).toBe("4");
  });

  it("results in the same board state as number-first input", async () => {
    const numberFirst = await openGame(makeGame({ id: "00000000-0000-4000-8000-0000000000a1" }));
    await userEvent.click(key(4));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    const a = numberFirst.stored();
    numberFirst.unmount();

    const cellFirst = await openGame(makeGame({ id: "00000000-0000-4000-8000-0000000000a2" }));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    await userEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "4" }));
    const b = cellFirst.stored();
    expect({ board: b.board, notes: b.notes, moves: b.moves, mistakes: b.mistakes }).toEqual({
      board: a.board,
      notes: a.notes,
      moves: a.moves,
      mistakes: a.mistakes,
    });
  });

  it("disables a number in the modal once all nine of it are on the board", async () => {
    const done = 5;
    let game = makeGame();
    for (let index = 0; index < CLASSIC_SOLUTION.length; index++) {
      if (CLASSIC_PUZZLE[index] === "0" && CLASSIC_SOLUTION[index] === String(done)) {
        game = placeNumber(game, index, done, { autoRemoveNotes: true }, TEST_NOW);
      }
    }
    const { stored } = await openGame(game);
    expect(key(done)).toHaveAccessibleName(`${done}, done`);

    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    const dialog = screen.getByRole("dialog", { name: "Number for row 1, column 3" });
    const doneButton = within(dialog).getByRole("button", { name: String(done) });
    expect(doneButton).toBeDisabled();
    await userEvent.click(doneButton);
    expect(stored().board.charAt(EMPTY.index)).toBe("0");
    expect(screen.getByRole("dialog")).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole("button", { name: String(EMPTY.solution) }));
    expect(stored().board.charAt(EMPTY.index)).toBe(String(EMPTY.solution));
  });

  it("disables a complete number in the notes modal too", async () => {
    const done = 5;
    let game = makeGame();
    for (let index = 0; index < CLASSIC_SOLUTION.length; index++) {
      if (CLASSIC_PUZZLE[index] === "0" && CLASSIC_SOLUTION[index] === String(done)) {
        game = placeNumber(game, index, done, { autoRemoveNotes: true }, TEST_NOW);
      }
    }
    await openGame(game);
    await userEvent.click(tool("Notes"));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    const dialog = screen.getByRole("dialog", { name: "Note for row 1, column 3" });
    expect(within(dialog).getByRole("button", { name: String(done) })).toBeDisabled();
    expect(within(dialog).getByRole("button", { name: String(EMPTY.solution) })).toBeEnabled();
  });

  it("offers every number in the modal while none is complete", async () => {
    await openGame();
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    const dialog = screen.getByRole("dialog");
    for (let digit = 1; digit <= 9; digit++) {
      expect(within(dialog).getByRole("button", { name: String(digit) })).toBeEnabled();
    }
  });

  it("erases a cell from the modal", async () => {
    const game = placeNumber(makeGame(), EMPTY.index, 7, { autoRemoveNotes: true }, TEST_NOW);
    const { stored } = await openGame(game);
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    await userEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: "Erase" }),
    );
    expect(stored().board.charAt(EMPTY.index)).toBe("0");
  });
});

describe("Keyboard input", () => {
  it("moves to a cell with the arrow keys and types a number into it", async () => {
    const { stored } = await openGame();
    await userEvent.tab();
    expect(tool("Menu")).toHaveFocus();
    await userEvent.tab();
    expect(cell(1, 1)).toHaveFocus();
    await userEvent.keyboard("{ArrowRight}{ArrowRight}");
    expect(cell(EMPTY.row, EMPTY.col)).toHaveFocus();
    await userEvent.keyboard(String(EMPTY.solution));
    expect(stored().board[EMPTY.index]).toBe(String(EMPTY.solution));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("erases the focused cell with Backspace", async () => {
    const { stored } = await openGame();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.keyboard(`{ArrowRight}{ArrowRight}${EMPTY.wrong}`);
    expect(stored().board[EMPTY.index]).toBe(String(EMPTY.wrong));
    await userEvent.keyboard("{Backspace}");
    expect(stored().board[EMPTY.index]).toBe("0");
  });

  it("does not type over a given number", async () => {
    const { stored } = await openGame();
    await userEvent.tab();
    await userEvent.tab();
    expect(cell(1, 1)).toHaveFocus();
    await userEvent.keyboard("9");
    expect(stored().board).toBe(CLASSIC_PUZZLE);
  });
});

describe("Notes mode", () => {
  it("toggles pencil marks with number-first input", async () => {
    await openGame();
    await userEvent.click(tool("Notes"));
    expect(tool("Notes")).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(key(1));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    await userEvent.click(key(2));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    expect(cell(EMPTY.row, EMPTY.col)).toHaveAccessibleName(/empty, selected, notes 1 2$/);
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    expect(cell(EMPTY.row, EMPTY.col)).toHaveAccessibleName(/empty, selected, notes 1$/);
  });

  it("toggles pencil marks with cell-first input", async () => {
    await openGame();
    await userEvent.click(tool("Notes"));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    await userEvent.click(
      within(screen.getByRole("dialog", { name: "Note for row 1, column 3" })).getByRole("button", {
        name: "6",
      }),
    );
    expect(cell(EMPTY.row, EMPTY.col)).toHaveAccessibleName(/notes 6/);
  });
});

describe("Notes mode cues", () => {
  it("releases the selected number when notes mode is turned on", async () => {
    await openGame();
    await userEvent.click(key(4));
    expect(key(4)).toHaveAttribute("aria-pressed", "true");
    await userEvent.click(tool("Notes"));
    expect(key(4)).toHaveAttribute("aria-pressed", "false");
    // Tapping an empty cell now opens the note picker instead of placing the 4.
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    expect(screen.getByRole("dialog", { name: "Note for row 1, column 3" })).toBeInTheDocument();
  });

  it("keeps the selected number when notes mode is turned off", async () => {
    await openGame();
    await userEvent.click(tool("Notes"));
    await userEvent.click(key(4));
    await userEvent.click(tool("Notes"));
    expect(key(4)).toHaveAttribute("aria-pressed", "true");
  });

  it("marks the board and the header while notes mode is on", async () => {
    await openGame(makeGame({ level: "medium" }));
    const board = screen.getByRole("grid", { name: "Puzzle" });
    expect(board).not.toHaveClass("eink-sudoku-board--notes");
    expect(screen.queryByText("Notes mode")).not.toBeInTheDocument();
    await userEvent.click(tool("Notes"));
    expect(board).toHaveClass("eink-sudoku-board--notes");
    expect(screen.getByText("Notes mode")).toBeInTheDocument();
    expect(screen.queryByText("Medium")).not.toBeInTheDocument();
    await userEvent.click(tool("Notes"));
    expect(board).not.toHaveClass("eink-sudoku-board--notes");
    expect(screen.getByText("Medium")).toBeInTheDocument();
  });
});

describe("Notes setting", () => {
  it("hides the Notes button when notes are turned off", async () => {
    await openGame(makeGame(), { settings: { notes: false } });
    expect(screen.queryByRole("button", { name: "Notes" })).not.toBeInTheDocument();
    for (const name of ["Undo", "Erase", `Hint ${HINTS_PER_GAME}`]) {
      expect(tool(name)).toBeInTheDocument();
    }
  });

  it("hides existing pencil marks while off and shows them again when turned on", async () => {
    const notes = new Array<number>(81).fill(0);
    notes[EMPTY.index] = 0b101; // notes 1 and 3
    const { services, stored } = await openGame(makeGame({ notes }), {
      settings: { notes: false },
    });
    expect(cell(EMPTY.row, EMPTY.col)).toHaveAccessibleName("Row 1, column 3, empty");
    services.settings.getState().setSetting("notes", true);
    await waitFor(() =>
      expect(cell(EMPTY.row, EMPTY.col)).toHaveAccessibleName("Row 1, column 3, empty, notes 1 3"),
    );
    expect(stored().notes[EMPTY.index]).toBe(0b101);
  });

  it("ends notes mode when notes are turned off mid-game, so numbers are placed again", async () => {
    const { services, stored } = await openGame();
    await userEvent.click(tool("Notes"));
    services.settings.getState().setSetting("notes", false);
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Notes" })).not.toBeInTheDocument(),
    );
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    const dialog = screen.getByRole("dialog", { name: "Number for row 1, column 3" });
    await userEvent.click(within(dialog).getByRole("button", { name: String(EMPTY.solution) }));
    expect(stored().board.charAt(EMPTY.index)).toBe(String(EMPTY.solution));
    expect(stored().notes[EMPTY.index]).toBe(0);
  });

  it("does not resume notes mode when notes are turned on again", async () => {
    const { services } = await openGame();
    await userEvent.click(tool("Notes"));
    services.settings.getState().setSetting("notes", false);
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Notes" })).not.toBeInTheDocument(),
    );
    services.settings.getState().setSetting("notes", true);
    await waitFor(() => expect(tool("Notes")).toHaveAttribute("aria-pressed", "false"));
  });
});

describe("Locked cells", () => {
  it("never change a given cell, by any input", async () => {
    const { stored } = await openGame();
    const before = stored();
    await userEvent.click(cell(1, 1)); // given 5, no number selected: no modal
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await userEvent.click(tool("Erase"));
    await userEvent.click(key(3));
    await userEvent.click(cell(1, 1));
    await userEvent.click(tool("Notes"));
    await userEvent.click(cell(1, 1));
    expect(stored().board).toBe(before.board);
    expect(stored().notes).toEqual(before.notes);
    expect(cell(1, 1)).toHaveAccessibleName(/^Row 1, column 1, 5, given/);
  });

  it("never change a hinted cell, including Erase", async () => {
    const { stored } = await openGame();
    await userEvent.click(tool(`Hint ${HINTS_PER_GAME}`));
    const hinted = stored().hintedCells[0] as number;
    const row = Math.floor(hinted / 9) + 1;
    const col = (hinted % 9) + 1;
    const value = stored().board.charAt(hinted);
    await userEvent.click(cell(row, col));
    await userEvent.click(tool("Erase"));
    await userEvent.click(key((Number(value) % 9) + 1));
    await userEvent.click(cell(row, col));
    expect(stored().board.charAt(hinted)).toBe(value);
  });
});

describe("Tools", () => {
  it("Erase clears the player's number and notes of the selected cell", async () => {
    const { stored } = await openGame();
    await userEvent.click(key(7));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    await userEvent.click(key(7));
    await userEvent.click(tool("Erase"));
    expect(stored().board.charAt(EMPTY.index)).toBe("0");
  });

  it("Undo restores the previous board and notes, also after a reload", async () => {
    const { stored, services, unmount } = await openGame();
    await userEvent.click(tool("Notes"));
    await userEvent.click(key(4));
    await userEvent.click(cell(1, 4)); // note 4 in a related cell
    await userEvent.click(tool("Notes"));
    await userEvent.click(cell(EMPTY.row, EMPTY.col)); // place 4: auto-removes the note
    expect(cell(1, 4)).toHaveAccessibleName("Row 1, column 4, empty");
    const gameId = stored().id;
    unmount();
    await flushWrites(services.dbName);

    // A fresh app on the same device storage: everything comes back from IndexedDB.
    await renderApp({}, createTestServices(services.dbName));
    useNavigation.getState().navigate({ name: "game", gameId });
    await screen.findByRole("grid", { name: "Puzzle" });
    await userEvent.click(tool("Undo"));
    expect(cell(EMPTY.row, EMPTY.col)).toHaveAccessibleName(/^Row 1, column 3, empty/);
    expect(cell(1, 4)).toHaveAccessibleName("Row 1, column 4, empty, notes 4");
  });

  it("autosaves after every move", async () => {
    const { stored } = await openGame();
    await userEvent.click(key(4));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    expect(stored().moves).toHaveLength(1);
    await userEvent.click(cell(1, 4));
    expect(stored().moves).toHaveLength(2);
  });
});

describe("Hints", () => {
  it("fills the next deducible cell correctly, selects it and counts down", async () => {
    const { stored } = await openGame();
    await userEvent.click(tool(`Hint ${HINTS_PER_GAME}`));
    const [hinted] = stored().hintedCells;
    expect(hinted).toBeDefined();
    const index = hinted as number;
    expect(stored().board.charAt(index)).toBe(CLASSIC_SOLUTION.charAt(index));
    expect(cell(Math.floor(index / 9) + 1, (index % 9) + 1)).toHaveAccessibleName(/hint, selected/);
    expect(tool(`Hint ${HINTS_PER_GAME - 1}`)).toBeEnabled();
  });

  it("is disabled and shows 0 when no hints are left", async () => {
    const { stored } = await openGame();
    for (let left = HINTS_PER_GAME; left > 0; left--) {
      await userEvent.click(tool(`Hint ${left}`));
    }
    expect(tool("Hint 0")).toBeDisabled();
    await userEvent.click(tool("Hint 0"));
    expect(stored().hintsUsed).toBe(HINTS_PER_GAME);
  });

  it("names the technique that finds the cell in the header until the next move", async () => {
    await openGame();
    await userEvent.click(tool(`Hint ${HINTS_PER_GAME}`));
    expect(screen.getByText(/^Hint: (Naked|Hidden) single$/)).toBeInTheDocument();
    await userEvent.click(tool("Undo"));
    expect(screen.queryByText(/^Hint:/)).not.toBeInTheDocument();
    expect(screen.getByText("Beginner")).toBeInTheDocument();
  });

  it("is hidden when hints are disabled", async () => {
    await openGame(makeGame(), { settings: { hints: false } });
    expect(screen.queryByRole("button", { name: /^Hint/ })).not.toBeInTheDocument();
  });
});

describe("Redo", () => {
  it("is disabled until a move is undone, then restores it", async () => {
    const { stored } = await openGame();
    expect(tool("Redo")).toBeDisabled();
    await userEvent.click(key(EMPTY.solution));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    await userEvent.click(tool("Undo"));
    expect(stored().board.charAt(EMPTY.index)).toBe("0");
    await userEvent.click(tool("Redo"));
    expect(stored().board.charAt(EMPTY.index)).toBe(String(EMPTY.solution));
    expect(tool("Redo")).toBeDisabled();
  });
});

describe("Show conflicts", () => {
  it("strikes through numbers that repeat in a row, column or box when on", async () => {
    await openGame(makeGame(), { settings: { showConflicts: true } });
    // 5 is given at row 1, column 1, so a 5 at row 1, column 3 repeats it.
    await userEvent.click(key(5));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    expect(cell(1, 1)).toHaveAccessibleName(/repeated/);
    expect(cell(EMPTY.row, EMPTY.col)).toHaveAccessibleName(/repeated/);
    expect(cell(EMPTY.row, EMPTY.col)).not.toHaveAccessibleName(/wrong/);
  });

  it("marks nothing when off", async () => {
    await openGame();
    await userEvent.click(key(5));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    expect(cell(EMPTY.row, EMPTY.col)).not.toHaveAccessibleName(/repeated/);
  });
});

describe("Show errors", () => {
  async function withEntries(showErrors: boolean) {
    let game = makeGame();
    game = placeNumber(game, EMPTY.index, EMPTY.wrong, { autoRemoveNotes: true }, TEST_NOW);
    game = placeNumber(
      game,
      3,
      Number(CLASSIC_SOLUTION.charAt(3)),
      { autoRemoveNotes: true },
      TEST_NOW,
    );
    return openGame(game, { settings: { showErrors } });
  }

  const inverted = () =>
    screen
      .getAllByRole("button", { name: /^Row/ })
      .filter((button) => button.classList.contains("eink-sudoku-board__cell--error"));

  it("inverts exactly the wrong cells when on", async () => {
    await withEntries(true);
    expect(inverted().map((button) => button.getAttribute("aria-label"))).toEqual([
      `Row 1, column 3, ${EMPTY.wrong}, wrong`,
    ]);
  });

  it("inverts nothing when off", async () => {
    await withEntries(false);
    expect(inverted()).toHaveLength(0);
  });

  it("takes effect immediately when switched on mid-game", async () => {
    const { services } = await withEntries(false);
    services.settings.getState().setSetting("showErrors", true);
    await waitFor(() => expect(inverted()).toHaveLength(1));
  });

  it("counts mistakes whatever the setting", async () => {
    const { stored } = await openGame();
    await userEvent.click(key(EMPTY.wrong));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    expect(stored().mistakes).toBe(1);
  });
});

describe("Highlight same number", () => {
  it("emphasises all cells with the selected number", async () => {
    await openGame();
    await userEvent.click(key(5));
    const highlighted = screen
      .getAllByRole("button", { name: /^Row/ })
      .filter((button) => button.classList.contains("eink-sudoku-board__cell--highlighted"));
    const fives = [...CLASSIC_PUZZLE].filter((c) => c === "5").length;
    expect(highlighted).toHaveLength(fives);
  });

  it("emphasises nothing when the setting is off", async () => {
    await openGame(makeGame(), { settings: { highlightSameNumber: false } });
    await userEvent.click(key(5));
    const highlighted = document.querySelectorAll(".eink-sudoku-board__cell--highlighted");
    expect(highlighted).toHaveLength(0);
  });
});

describe("Completion", () => {
  it("locks the board, stores the game as completed and shows the finish screen", async () => {
    let game = makeGame({ level: "beginner", elapsedMs: 125_000 });
    for (let i = 0; i < 81; i++) {
      if (i !== EMPTY.index && CLASSIC_PUZZLE.charAt(i) === "0") {
        game = placeNumber(
          game,
          i,
          Number(CLASSIC_SOLUTION.charAt(i)),
          { autoRemoveNotes: true },
          TEST_NOW,
        );
      }
    }
    const { stored } = await openGame(game);
    await userEvent.click(key(EMPTY.solution));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));

    expect(stored().status).toBe("completed");
    expect(stored().finishedAt).not.toBeNull();
    const panel = screen.getByRole("region", { name: "Well done!" });
    expect(panel).toHaveTextContent("You solved the puzzle.");
    expect(panel).toHaveTextContent("Beginner");
    expect(panel).toHaveTextContent("2:05");
    expect(panel).toHaveTextContent("Hints used0");
    expect(panel).toHaveTextContent("Mistakes0");
    expect(panel).toHaveTextContent("New best time");
    expect(screen.queryByRole("group", { name: "Numbers" })).not.toBeInTheDocument();

    await userEvent.click(cell(1, 4));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("offers a new game of the same level and Home", async () => {
    const { services } = await openGame(makeCompletedGame({ level: "expert" }));
    await userEvent.click(
      within(screen.getByRole("region", { name: /Well done/ })).getByRole("button", {
        name: "New game",
      }),
    );
    await waitFor(() =>
      expect(
        Object.values(services.games.getState().games).filter((g) => g.status === "in_progress"),
      ).toHaveLength(1),
    );
    const fresh = Object.values(services.games.getState().games).find(
      (g) => g.status === "in_progress",
    );
    expect(fresh?.level).toBe("expert");
  });

  it("does not claim a new best time when slower than before", async () => {
    const earlier = makeCompletedGame({ elapsedMs: 10_000 });
    await openGame(makeCompletedGame({ elapsedMs: 60_000 }), { games: [earlier] });
    expect(screen.getByRole("region", { name: /Well done/ })).not.toHaveTextContent(
      "New best time",
    );
  });
});

describe("Full board that is not solved", () => {
  /** A game whose board is full except the empty cell, all correct. */
  function almostSolved(): GameRecord {
    let game = makeGame();
    for (let i = 0; i < 81; i++) {
      if (i !== EMPTY.index && CLASSIC_PUZZLE.charAt(i) === "0") {
        game = placeNumber(
          game,
          i,
          Number(CLASSIC_SOLUTION.charAt(i)),
          { autoRemoveNotes: true },
          TEST_NOW,
        );
      }
    }
    return game;
  }

  it("says so and keeps the controls, then finishes once the number is fixed", async () => {
    const { stored } = await openGame(almostSolved());
    expect(screen.queryByRole("status")).not.toBeInTheDocument();

    await userEvent.click(key(EMPTY.wrong));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    expect(screen.getByRole("status")).toHaveTextContent("The board is full but not solved yet.");
    expect(stored().status).toBe("in_progress");
    expect(stored().mistakes).toBe(1);
    expect(tool("Erase")).toBeEnabled();

    await userEvent.click(key(EMPTY.solution));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    expect(screen.queryByText("The board is full but not solved yet.")).not.toBeInTheDocument();
    expect(stored().status).toBe("completed");
    expect(stored().mistakes).toBe(1);
    expect(screen.getByRole("region", { name: "Well done!" })).toBeInTheDocument();
  });
});

describe("Check board", () => {
  const openCheck = async () => {
    await userEvent.click(tool("Menu"));
    await userEvent.click(
      within(screen.getByRole("dialog", { name: "Menu" })).getByRole("button", {
        name: "Check board",
      }),
    );
    return screen.getByRole("dialog", { name: "Check board" });
  };

  it("says the board looks good when every number is right, and Continue returns to the game", async () => {
    const { stored } = await openGame();
    await userEvent.click(key(EMPTY.solution));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    const before = stored();
    const dialog = await openCheck();
    expect(dialog).toHaveTextContent("Looks good so far.");
    await userEvent.click(within(dialog).getByRole("button", { name: "Continue" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(stored()).toEqual(before);
  });

  it("says something is wrong without showing where or counting a mistake", async () => {
    const { stored } = await openGame(makeGame(), { settings: { showErrors: false } });
    await userEvent.click(key(EMPTY.wrong));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    const dialog = await openCheck();
    expect(dialog).toHaveTextContent("Something is not right yet.");
    expect(dialog).not.toHaveTextContent(/row|column/i);
    expect(stored().mistakes).toBe(1);
    await userEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(stored().mistakes).toBe(1);
  });

  it.each([
    ["completed", makeCompletedGame()],
    ["abandoned", makeGame({ status: "abandoned" })],
  ])("is not offered for a %s game", async (_, game) => {
    await openGame(game);
    await userEvent.click(tool("Menu"));
    expect(
      within(screen.getByRole("dialog", { name: "Menu" })).queryByRole("button", {
        name: "Check board",
      }),
    ).toBeNull();
  });
});

describe("Menu", () => {
  const openMenu = () => userEvent.click(tool("Menu"));
  const menu = () => screen.getByRole("dialog", { name: "Menu" });

  it("lists the game actions first, then a second group ending with Home", async () => {
    await openGame();
    await openMenu();
    const groups = [
      ["New game", "How to play", "Restart puzzle", "Abandon game"],
      ["Settings", "Check board", "Fill in all notes", "Solve puzzle", "Home"],
    ];
    const buttons = within(menu())
      .getAllByRole("button")
      .filter((button) => button.getAttribute("aria-label") !== "Close menu");
    expect(buttons.map((button) => button.textContent)).toEqual(groups.flat());
    const groupOf = (name: string) =>
      within(menu()).getByRole("button", { name }).closest(".eink-game-menu__group");
    for (const group of groups) {
      for (const name of group) expect(groupOf(name)).toBe(groupOf(group[0] ?? ""));
    }
    expect(groupOf("New game")).not.toBe(groupOf("Settings"));
  });

  it("Fill in all notes writes every candidate as pencil marks, undone in one step", async () => {
    const { stored } = await openGame();
    await openMenu();
    await userEvent.click(within(menu()).getByRole("button", { name: "Fill in all notes" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(cell(EMPTY.row, EMPTY.col)).toHaveAccessibleName(/notes 1 2 4$/);
    await userEvent.click(tool("Undo"));
    expect(stored().notes.every((mask) => mask === 0)).toBe(true);
  });

  it("offers no Fill in all notes while notes are turned off", async () => {
    await openGame(makeGame(), { settings: { notes: false } });
    await openMenu();
    expect(within(menu()).queryByRole("button", { name: "Fill in all notes" })).toBeNull();
  });

  it("Restart puzzle asks for confirmation, then clears every entry but keeps the mistakes", async () => {
    const { stored } = await openGame();
    await userEvent.click(key(EMPTY.wrong));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    await openMenu();
    await userEvent.click(within(menu()).getByRole("button", { name: "Restart puzzle" }));
    const confirm = screen.getByRole("dialog", { name: "Restart puzzle?" });
    expect(stored().board).not.toBe(CLASSIC_PUZZLE);
    await userEvent.click(within(confirm).getByRole("button", { name: "Restart puzzle" }));
    expect(stored().board).toBe(CLASSIC_PUZZLE);
    expect(stored().mistakes).toBe(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(cell(EMPTY.row, EMPTY.col)).toHaveAccessibleName(/empty/);
  });

  it("Restart puzzle can be cancelled and keeps the entries", async () => {
    const { stored } = await openGame();
    await userEvent.click(key(EMPTY.wrong));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    await openMenu();
    await userEvent.click(within(menu()).getByRole("button", { name: "Restart puzzle" }));
    await userEvent.click(screen.getByRole("button", { name: "Keep playing" }));
    expect(stored().board.charAt(EMPTY.index)).toBe(String(EMPTY.wrong));
  });

  it("Abandon game asks for confirmation, marks the game abandoned and returns home", async () => {
    const { stored } = await openGame();
    await openMenu();
    await userEvent.click(within(menu()).getByRole("button", { name: "Abandon game" }));
    const confirm = screen.getByRole("dialog", { name: "Abandon game?" });
    expect(stored().status).toBe("in_progress");
    await userEvent.click(within(confirm).getByRole("button", { name: "Abandon game" }));
    expect(stored().status).toBe("abandoned");
    expect(screen.getByRole("heading", { name: "Sudoblo" })).toBeInTheDocument();
  });

  it("Solve puzzle asks for confirmation, then shows the solution with the starting numbers inverted", async () => {
    const { stored } = await openGame();
    await openMenu();
    await userEvent.click(within(menu()).getByRole("button", { name: "Solve puzzle" }));
    const confirm = screen.getByRole("dialog", { name: "Solve puzzle?" });
    expect(stored().status).toBe("in_progress");
    await userEvent.click(within(confirm).getByRole("button", { name: "Solve puzzle" }));

    expect(stored()).toMatchObject({ status: "auto_solved", board: CLASSIC_SOLUTION });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByText("Beginner · Solved automatically")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Solved automatically" })).toBeInTheDocument();
    const board = screen.getByRole("grid", { name: "Puzzle" });
    const inverted = board.querySelectorAll(".eink-sudoku-board__cell--inverted");
    expect(inverted).toHaveLength([...CLASSIC_PUZZLE].filter((c) => c !== "0").length);
    expect(cell(1, 1)).toHaveClass("eink-sudoku-board__cell--inverted");
    expect(cell(EMPTY.row, EMPTY.col)).toHaveAccessibleName(
      new RegExp(`^Row 1, column 3, ${EMPTY.solution}`),
    );
    expect(cell(EMPTY.row, EMPTY.col)).not.toHaveClass("eink-sudoku-board__cell--inverted");
    expect(screen.queryByRole("group", { name: "Numbers" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument();
  });

  it("Solve puzzle can be cancelled and keeps the game going", async () => {
    const { stored } = await openGame();
    await openMenu();
    await userEvent.click(within(menu()).getByRole("button", { name: "Solve puzzle" }));
    await userEvent.click(screen.getByRole("button", { name: "Keep playing" }));
    expect(stored().status).toBe("in_progress");
    expect(within(menu()).getByRole("button", { name: "Solve puzzle" })).toBeInTheDocument();
  });

  it("offers no game actions for a finished game", async () => {
    await openGame(makeCompletedGame());
    await openMenu();
    for (const name of ["Fill in all notes", "Restart puzzle"]) {
      expect(within(menu()).queryByRole("button", { name })).not.toBeInTheDocument();
    }
    expect(within(menu()).queryByRole("button", { name: "Solve puzzle" })).not.toBeInTheDocument();
    expect(within(menu()).queryByRole("button", { name: "Abandon game" })).not.toBeInTheDocument();
  });

  it("a game solved automatically offers a new game and Home, and is listed as such", async () => {
    await openGame(makeCompletedGame({ status: "auto_solved", level: "medium" }));
    const panel = screen.getByRole("region", { name: "Solved automatically" });
    expect(within(panel).getByRole("button", { name: "New game" })).toBeInTheDocument();
    await userEvent.click(within(panel).getByRole("button", { name: "Home" }));
    expect(screen.getByRole("region", { name: "Last results" })).toHaveTextContent(
      "Solved automatically",
    );
  });

  it("Home keeps the game in progress so it can be continued", async () => {
    const { stored } = await openGame();
    await openMenu();
    await userEvent.click(within(menu()).getByRole("button", { name: "Home" }));
    expect(stored().status).toBe("in_progress");
    expect(screen.getByRole("region", { name: "Continue" })).toBeInTheDocument();
  });

  it("How to play returns to the unchanged game", async () => {
    const { stored } = await openGame();
    await userEvent.click(key(4));
    await userEvent.click(cell(EMPTY.row, EMPTY.col));
    const before = stored();
    await openMenu();
    await userEvent.click(within(menu()).getByRole("button", { name: "How to play" }));
    expect(screen.getByRole("heading", { name: "How to play" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("grid", { name: "Puzzle" })).toBeInTheDocument();
    expect(stored().board).toBe(before.board);
    expect(stored().moves).toEqual(before.moves);
    expect(cell(EMPTY.row, EMPTY.col)).toHaveAccessibleName(/^Row 1, column 3, 4/);
  });

  it("New game abandons the current regular game and starts the chosen level", async () => {
    const { stored, services } = await openGame();
    await openMenu();
    await userEvent.click(within(menu()).getByRole("button", { name: "New game" }));
    const dialog = screen.getByRole("dialog", { name: "New game" });
    expect(dialog).toHaveTextContent("abandons your unfinished game");
    await userEvent.click(within(dialog).getByRole("button", { name: "Medium" }));
    await waitFor(() => expect(stored().status).toBe("abandoned"));
    const fresh = Object.values(services.games.getState().games).find(
      (g) => g.status === "in_progress",
    );
    expect(fresh?.level).toBe("medium");
  });

  it("Settings opens the settings and Back returns to the game", async () => {
    await openGame();
    await openMenu();
    await userEvent.click(within(menu()).getByRole("button", { name: "Settings" }));
    expect(screen.getByRole("heading", { name: "Settings" })).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("grid", { name: "Puzzle" })).toBeInTheDocument();
  });
});
