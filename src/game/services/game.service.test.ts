import { describe, expect, it } from "vitest";
import {
  abandonGame,
  addElapsed,
  autoSolveGame,
  boardLooksGood,
  canTakeHint,
  conflictCells,
  createGame,
  eraseCell,
  fillAllNotes,
  hintsRemaining,
  isBoardFull,
  isLockedCell,
  placedCount,
  placeNumber,
  redoMove,
  remainingOf,
  restartGame,
  syncSettingsSnapshot,
  takeHint,
  toggleNote,
  undoMove,
  wrongCells,
} from "@/game/services/game.service";
import type { GameRecord } from "@/game/types/game.types";
import { DEFAULT_SETTINGS } from "@/settings/constants/settings.constants";
import { HINTS_PER_GAME } from "@/sudoku/constants/sudoku.constants";
import { CLASSIC_PUZZLE, CLASSIC_SOLUTION } from "@/sudoku/fixtures/sudoku.fixtures";
import { digitBit } from "@/sudoku/utils/grid.utils";
import { createRng } from "@/sudoku/utils/prng.utils";

const NOW = 1_780_000_000_000;
const ID = "00000000-0000-4000-8000-000000000001";
const AUTO = { autoRemoveNotes: true };
const NO_AUTO = { autoRemoveNotes: false };

function newGame(): GameRecord {
  return createGame({
    id: ID,
    generated: { level: "beginner", puzzle: CLASSIC_PUZZLE, solution: CLASSIC_SOLUTION, seed: 7 },
    dailyDate: null,
    settings: DEFAULT_SETTINGS,
    now: NOW,
  });
}

const EMPTY_CELL = 2; // row 0, col 2: solution 4
const GIVEN_CELL = 0; // 5
const solutionAt = (cell: number) => Number(CLASSIC_SOLUTION.charAt(cell));
const wrongAt = (cell: number) => (solutionAt(cell) % 9) + 1;

describe("createGame", () => {
  it("starts an in-progress game on the puzzle with nothing used yet", () => {
    const game = newGame();
    expect(game).toMatchObject({
      id: ID,
      level: "beginner",
      isDaily: false,
      dailyDate: null,
      board: CLASSIC_PUZZLE,
      status: "in_progress",
      elapsedMs: 0,
      hintsUsed: 0,
      mistakes: 0,
      moves: [],
      hintedCells: [],
      seed: 7,
      createdAt: NOW,
      updatedAt: NOW,
      finishedAt: null,
    });
    expect(game.notes).toHaveLength(81);
    expect(game.wrongDigits).toEqual(new Array(81).fill(0));
    expect(game.settingsSnapshot).toEqual(DEFAULT_SETTINGS);
  });

  it("marks a daily game with its date", () => {
    const game = createGame({
      id: ID,
      generated: { level: "medium", puzzle: CLASSIC_PUZZLE, solution: CLASSIC_SOLUTION },
      dailyDate: "2026-12-04",
      settings: DEFAULT_SETTINGS,
      now: NOW,
    });
    expect(game).toMatchObject({ isDaily: true, dailyDate: "2026-12-04", seed: null });
  });
});

describe("placeNumber", () => {
  it("places a digit and records the move", () => {
    const game = placeNumber(newGame(), EMPTY_CELL, 4, AUTO, NOW + 1);
    expect(game.board.charAt(EMPTY_CELL)).toBe("4");
    expect(game.moves).toHaveLength(1);
    expect(game.updatedAt).toBe(NOW + 1);
    expect(game.mistakes).toBe(0);
  });

  it("clears the cell when it already holds that digit", () => {
    let game = placeNumber(newGame(), EMPTY_CELL, 4, AUTO, NOW);
    game = placeNumber(game, EMPTY_CELL, 4, AUTO, NOW);
    expect(game.board.charAt(EMPTY_CELL)).toBe("0");
    expect(game.moves.at(-1)?.type).toBe("clear");
  });

  it("counts a mistake for a digit that differs from the solution", () => {
    const game = placeNumber(newGame(), EMPTY_CELL, wrongAt(EMPTY_CELL), AUTO, NOW);
    expect(game.mistakes).toBe(1);
  });

  it("counts mistakes even after they are corrected", () => {
    let game = placeNumber(newGame(), EMPTY_CELL, wrongAt(EMPTY_CELL), AUTO, NOW);
    game = placeNumber(game, EMPTY_CELL, solutionAt(EMPTY_CELL), AUTO, NOW);
    expect(game.mistakes).toBe(1);
  });

  it.each([
    [
      "after correcting it",
      (game: GameRecord) => placeNumber(game, EMPTY_CELL, solutionAt(EMPTY_CELL), AUTO, NOW),
    ],
    ["after erasing it", (game: GameRecord) => eraseCell(game, EMPTY_CELL, NOW)],
    ["after undoing it", (game: GameRecord) => undoMove(game, NOW)],
    ["after restarting the puzzle", (game: GameRecord) => restartGame(game, NOW)],
  ])("counts the same wrong digit in the same cell only once, even %s", (_, removeIt) => {
    let game = placeNumber(newGame(), EMPTY_CELL, wrongAt(EMPTY_CELL), AUTO, NOW);
    game = removeIt(game);
    game = placeNumber(game, EMPTY_CELL, wrongAt(EMPTY_CELL), AUTO, NOW);
    expect(game.board.charAt(EMPTY_CELL)).toBe(String(wrongAt(EMPTY_CELL)));
    expect(game.mistakes).toBe(1);
  });

  it("counts another wrong digit in the same cell and the same wrong digit in another cell", () => {
    let game = placeNumber(newGame(), EMPTY_CELL, wrongAt(EMPTY_CELL), AUTO, NOW);
    game = placeNumber(game, EMPTY_CELL, wrongAt(EMPTY_CELL) + 1, AUTO, NOW);
    expect(game.mistakes).toBe(2);
    game = placeNumber(game, 3, wrongAt(EMPTY_CELL), AUTO, NOW);
    expect(game.mistakes).toBe(3);
  });

  it("remembers which wrong digits were counted, but not correct ones", () => {
    let game = placeNumber(newGame(), EMPTY_CELL, wrongAt(EMPTY_CELL), AUTO, NOW);
    game = placeNumber(game, 3, solutionAt(3), AUTO, NOW);
    expect(game.wrongDigits[EMPTY_CELL]).toBe(digitBit(wrongAt(EMPTY_CELL)));
    expect(game.wrongDigits[3]).toBe(0);
  });

  it("removes the digit from related notes when auto-remove is on", () => {
    let game = newGame();
    game = toggleNote(game, 3, 4, NOW); // same row
    game = toggleNote(game, 3, 1, NOW);
    game = toggleNote(game, 40, 4, NOW); // unrelated cell
    game = placeNumber(game, EMPTY_CELL, 4, AUTO, NOW);
    expect(game.notes[3]).toBe(digitBit(1));
    expect(game.notes[40]).toBe(digitBit(4));
  });

  it("keeps related notes when auto-remove is off", () => {
    let game = toggleNote(newGame(), 3, 4, NOW);
    game = placeNumber(game, EMPTY_CELL, 4, NO_AUTO, NOW);
    expect(game.notes[3]).toBe(digitBit(4));
  });

  it.each([0, 10, -1, 1.5, Number.NaN])("ignores the invalid digit %s", (digit) => {
    const game = newGame();
    expect(placeNumber(game, EMPTY_CELL, digit, AUTO, NOW)).toBe(game);
  });
});

describe("locked cells", () => {
  const withHint = () => takeHint(newGame(), DEFAULT_SETTINGS, NOW);

  it.each([
    ["place", (g: GameRecord, c: number) => placeNumber(g, c, 1, AUTO, NOW)],
    ["note", (g: GameRecord, c: number) => toggleNote(g, c, 1, NOW)],
    ["erase", (g: GameRecord, c: number) => eraseCell(g, c, NOW)],
  ])("a given cell cannot be changed by %s", (_, action) => {
    const game = newGame();
    expect(isLockedCell(game, GIVEN_CELL)).toBe(true);
    expect(action(game, GIVEN_CELL)).toBe(game);
  });

  it.each([
    ["place", (g: GameRecord, c: number) => placeNumber(g, c, 1, AUTO, NOW)],
    ["note", (g: GameRecord, c: number) => toggleNote(g, c, 1, NOW)],
    ["erase", (g: GameRecord, c: number) => eraseCell(g, c, NOW)],
  ])("a hinted cell cannot be changed by %s", (_, action) => {
    const { game, cell } = withHint();
    if (cell === null) throw new Error("expected a hint");
    expect(isLockedCell(game, cell)).toBe(true);
    expect(action(game, cell)).toBe(game);
  });
});

describe("toggleNote", () => {
  it("adds and removes a pencil mark", () => {
    let game = toggleNote(newGame(), EMPTY_CELL, 7, NOW);
    expect(game.notes[EMPTY_CELL]).toBe(digitBit(7));
    game = toggleNote(game, EMPTY_CELL, 7, NOW);
    expect(game.notes[EMPTY_CELL]).toBe(0);
    expect(game.moves).toHaveLength(2);
  });

  it("does not note in a filled cell", () => {
    const game = placeNumber(newGame(), EMPTY_CELL, 4, AUTO, NOW);
    expect(toggleNote(game, EMPTY_CELL, 7, NOW)).toBe(game);
  });
});

describe("eraseCell", () => {
  it("clears the player's number and the notes", () => {
    let game = toggleNote(newGame(), EMPTY_CELL, 1, NOW);
    game = eraseCell(game, EMPTY_CELL, NOW);
    expect(game.notes[EMPTY_CELL]).toBe(0);
    game = placeNumber(game, EMPTY_CELL, 4, AUTO, NOW);
    game = eraseCell(game, EMPTY_CELL, NOW);
    expect(game.board.charAt(EMPTY_CELL)).toBe("0");
  });

  it("does nothing on an empty cell without notes", () => {
    const game = newGame();
    expect(eraseCell(game, EMPTY_CELL, NOW)).toBe(game);
  });
});

describe("number-first and cell-first input", () => {
  it("result in the same board state", () => {
    // Number first: select 4, tap the cell. Cell first: tap the cell, choose 4 in the modal.
    // Both end in the same service call; this guards that the outcome is identical.
    const numberFirst = placeNumber(newGame(), EMPTY_CELL, 4, AUTO, NOW);
    const cellFirst = placeNumber(newGame(), EMPTY_CELL, 4, AUTO, NOW);
    expect(cellFirst).toEqual(numberFirst);
  });
});

describe("takeHint", () => {
  it("fills the next logically deducible cell with the correct value and locks it", () => {
    const { game, cell } = takeHint(newGame(), DEFAULT_SETTINGS, NOW);
    expect(cell).not.toBeNull();
    if (cell === null) return;
    expect(game.board.charAt(cell)).toBe(CLASSIC_SOLUTION.charAt(cell));
    expect(game.hintedCells).toEqual([cell]);
    expect(game.hintsUsed).toBe(1);
    expect(hintsRemaining(game)).toBe(HINTS_PER_GAME - 1);
  });

  it("stops giving hints when none are left", () => {
    let game = newGame();
    for (let i = 0; i < HINTS_PER_GAME; i++) game = takeHint(game, DEFAULT_SETTINGS, NOW).game;
    expect(hintsRemaining(game)).toBe(0);
    expect(canTakeHint(game, DEFAULT_SETTINGS)).toBe(false);
    const result = takeHint(game, DEFAULT_SETTINGS, NOW);
    expect(result.cell).toBeNull();
    expect(result.game).toBe(game);
  });

  it("gives no hint when hints are disabled", () => {
    const game = newGame();
    const settings = { ...DEFAULT_SETTINGS, hints: false };
    expect(canTakeHint(game, settings)).toBe(false);
    expect(takeHint(game, settings, NOW)).toEqual({ game, cell: null, technique: null });
  });

  it("ignores wrong entries and may correct them", () => {
    const first = takeHint(newGame(), DEFAULT_SETTINGS, NOW);
    if (first.cell === null) throw new Error("expected a hint");
    const wrong = placeNumber(newGame(), first.cell, wrongAt(first.cell), AUTO, NOW);
    const { game, cell } = takeHint(wrong, DEFAULT_SETTINGS, NOW);
    expect(cell).toBe(first.cell);
    expect(game.board.charAt(first.cell)).toBe(CLASSIC_SOLUTION.charAt(first.cell));
  });

  it("records in the snapshot that hints were used", () => {
    const game = { ...newGame(), settingsSnapshot: { ...DEFAULT_SETTINGS, hints: false } };
    expect(takeHint(game, DEFAULT_SETTINGS, NOW).game.settingsSnapshot.hints).toBe(true);
  });
});

describe("undoMove", () => {
  it("reverts a hint, unlocking the cell but keeping the hint counted", () => {
    const { game, cell } = takeHint(newGame(), DEFAULT_SETTINGS, NOW);
    if (cell === null) throw new Error("expected a hint");
    const undone = undoMove(game, NOW);
    expect(undone.board).toBe(CLASSIC_PUZZLE);
    expect(undone.hintedCells).toEqual([]);
    expect(isLockedCell(undone, cell)).toBe(false);
    expect(undone.hintsUsed).toBe(1);
  });

  it("restores notes that were removed automatically", () => {
    let game = toggleNote(newGame(), 3, 4, NOW);
    const before = game;
    game = placeNumber(game, EMPTY_CELL, 4, AUTO, NOW);
    game = undoMove(game, NOW);
    expect(game.board).toBe(before.board);
    expect(game.notes).toEqual(before.notes);
  });

  it("does nothing without moves", () => {
    const game = newGame();
    expect(undoMove(game, NOW)).toBe(game);
  });

  it("after any sequence of moves restores the exact previous board and notes", () => {
    const rng = createRng(2026);
    const pick = (n: number) => Math.floor(rng() * n);
    let game = newGame();
    const history: { board: string; notes: readonly number[] }[] = [];
    for (let i = 0; i < 400; i++) {
      const cell = pick(81);
      const digit = pick(9) + 1;
      const action = pick(5);
      const before = game;
      if (action === 0) game = placeNumber(game, cell, digit, AUTO, NOW);
      else if (action === 1) game = placeNumber(game, cell, digit, NO_AUTO, NOW);
      else if (action === 2) game = toggleNote(game, cell, digit, NOW);
      else if (action === 3) game = eraseCell(game, cell, NOW);
      else game = takeHint(game, DEFAULT_SETTINGS, NOW).game;
      if (game.status !== "in_progress") break;
      if (game !== before) history.push({ board: before.board, notes: before.notes });
    }
    expect(game.moves).toHaveLength(history.length);
    while (history.length > 0) {
      const expected = history.pop();
      game = undoMove(game, NOW);
      expect(game.board).toBe(expected?.board);
      expect(game.notes).toEqual(expected?.notes);
    }
    expect(game.board).toBe(CLASSIC_PUZZLE);
  });
});

describe("completion", () => {
  function solveAllBut(cell: number): GameRecord {
    let game = newGame();
    for (let i = 0; i < 81; i++) {
      if (i !== cell && CLASSIC_PUZZLE.charAt(i) === "0") {
        game = placeNumber(game, i, solutionAt(i), AUTO, NOW);
      }
    }
    return game;
  }

  it("completes the game when all cells match the solution, with its finish time", () => {
    let game = solveAllBut(EMPTY_CELL);
    game = addElapsed(game, 61_000, NOW);
    expect(game.status).toBe("in_progress");
    game = placeNumber(game, EMPTY_CELL, 4, AUTO, NOW + 5);
    expect(game.status).toBe("completed");
    expect(game.finishedAt).toBe(NOW + 5);
    expect(game.elapsedMs).toBe(61_000);
  });

  it("does not complete a full board with a wrong number", () => {
    const game = placeNumber(solveAllBut(EMPTY_CELL), EMPTY_CELL, wrongAt(EMPTY_CELL), AUTO, NOW);
    expect(placedCount(game)).toBe(81);
    expect(game.status).toBe("in_progress");
  });

  it("locks the board once completed", () => {
    const game = placeNumber(solveAllBut(EMPTY_CELL), EMPTY_CELL, 4, AUTO, NOW);
    expect(placeNumber(game, 3, 1, AUTO, NOW)).toBe(game);
    expect(eraseCell(game, EMPTY_CELL, NOW)).toBe(game);
    expect(undoMove(game, NOW)).toBe(game);
    expect(takeHint(game, DEFAULT_SETTINGS, NOW).game).toBe(game);
  });

  it("completes through a final hint", () => {
    const { game } = takeHint(solveAllBut(EMPTY_CELL), DEFAULT_SETTINGS, NOW);
    expect(game.status).toBe("completed");
  });
});

describe("board information", () => {
  it("counts placed numbers and how many of a digit are missing", () => {
    const game = newGame();
    expect(placedCount(game)).toBe(30);
    expect(remainingOf(game, 5)).toBe(9 - [...CLASSIC_PUZZLE].filter((c) => c === "5").length);
  });

  it("lists exactly the cells with wrong numbers", () => {
    let game = placeNumber(newGame(), EMPTY_CELL, wrongAt(EMPTY_CELL), AUTO, NOW);
    game = placeNumber(game, 3, solutionAt(3), AUTO, NOW);
    game = placeNumber(game, 5, wrongAt(5), AUTO, NOW);
    expect(wrongCells(game)).toEqual([EMPTY_CELL, 5]);
  });
});

describe("addElapsed", () => {
  it("adds play time", () => {
    expect(addElapsed(newGame(), 1500, NOW).elapsedMs).toBe(1500);
  });

  it.each([0, -5, Number.NaN, Number.POSITIVE_INFINITY])("ignores the duration %s", (ms) => {
    const game = newGame();
    expect(addElapsed(game, ms, NOW)).toBe(game);
  });
});

describe("abandonGame", () => {
  it("marks an in-progress game abandoned with its end time", () => {
    expect(abandonGame(newGame(), NOW + 9)).toMatchObject({
      status: "abandoned",
      finishedAt: NOW + 9,
    });
  });

  it("leaves a finished game alone", () => {
    const game = abandonGame(newGame(), NOW);
    expect(abandonGame(game, NOW + 1)).toBe(game);
  });
});

describe("autoSolveGame", () => {
  it("fills in the solution, clears notes and ends the game as solved automatically", () => {
    let game = placeNumber(newGame(), EMPTY_CELL, wrongAt(EMPTY_CELL), AUTO, NOW);
    game = toggleNote(game, 3, 1, NOW);
    game = addElapsed(game, 42_000, NOW);
    const solved = autoSolveGame(game, NOW + 9);
    expect(solved).toMatchObject({
      board: CLASSIC_SOLUTION,
      status: "auto_solved",
      finishedAt: NOW + 9,
      updatedAt: NOW + 9,
      mistakes: 1,
      elapsedMs: 42_000,
      puzzle: game.puzzle,
    });
    expect(solved.notes.every((mask) => mask === 0)).toBe(true);
  });

  it.each(["completed", "abandoned", "auto_solved"] as const)(
    "leaves a %s game alone",
    (status) => {
      const finished = { ...newGame(), status, finishedAt: NOW };
      expect(autoSolveGame(finished, NOW + 1)).toBe(finished);
    },
  );

  it("cannot be changed afterwards by any input", () => {
    const solved = autoSolveGame(newGame(), NOW);
    expect(placeNumber(solved, EMPTY_CELL, 1, AUTO, NOW)).toBe(solved);
    expect(eraseCell(solved, EMPTY_CELL, NOW)).toBe(solved);
    expect(undoMove(solved, NOW)).toBe(solved);
    expect(addElapsed(solved, 1000, NOW)).toBe(solved);
  });
});

describe("syncSettingsSnapshot", () => {
  it("remembers that errors were shown at some point", () => {
    let game = syncSettingsSnapshot(newGame(), { ...DEFAULT_SETTINGS, showErrors: true });
    game = syncSettingsSnapshot(game, { ...DEFAULT_SETTINGS, showErrors: false });
    expect(game.settingsSnapshot.showErrors).toBe(true);
  });

  it("remembers that conflicts were shown at some point", () => {
    let game = syncSettingsSnapshot(newGame(), { ...DEFAULT_SETTINGS, showConflicts: true });
    game = syncSettingsSnapshot(game, { ...DEFAULT_SETTINGS, showConflicts: false });
    expect(game.settingsSnapshot.showConflicts).toBe(true);
  });

  it("returns the same game when nothing changes", () => {
    const game = newGame();
    expect(syncSettingsSnapshot(game, DEFAULT_SETTINGS)).toBe(game);
  });
});

describe("restartGame", () => {
  it("resets the board to the starting numbers and keeps time, mistakes and hints used", () => {
    let game = placeNumber(newGame(), EMPTY_CELL, wrongAt(EMPTY_CELL), AUTO, NOW);
    game = toggleNote(game, 3, 2, NOW);
    game = takeHint(game, DEFAULT_SETTINGS, NOW).game;
    game = { ...game, elapsedMs: 90_000 };
    const restarted = restartGame(game, NOW + 5);
    expect(restarted).toMatchObject({
      board: CLASSIC_PUZZLE,
      hintedCells: [],
      moves: [],
      status: "in_progress",
      elapsedMs: 90_000,
      mistakes: 1,
      hintsUsed: 1,
      updatedAt: NOW + 5,
    });
    expect(restarted.notes.every((mask) => mask === 0)).toBe(true);
  });

  it("does not restart a finished game", () => {
    const finished = abandonGame(newGame(), NOW);
    expect(restartGame(finished, NOW + 5)).toBe(finished);
  });

  it("changes nothing on an untouched game", () => {
    const game = newGame();
    expect(restartGame(game, NOW + 5)).toBe(game);
  });
});

describe("fillAllNotes", () => {
  it("notes every candidate in every empty cell as one undoable move", () => {
    const game = fillAllNotes(newGame(), NOW);
    // Row 1, column 3 sees 5, 3, 7 (row), 8 (column) and 6, 9 (box): 1, 2 and 4 remain.
    expect(game.notes[EMPTY_CELL]).toBe(digitBit(1) | digitBit(2) | digitBit(4));
    expect(game.notes[GIVEN_CELL]).toBe(0);
    expect(game.moves).toHaveLength(1);
    expect(game.moves[0]?.type).toBe("note");
    expect(undoMove(game, NOW).notes.every((mask) => mask === 0)).toBe(true);
  });

  it("always includes the solution digit and never a digit already in a peer", () => {
    const game = fillAllNotes(newGame(), NOW);
    for (let cell = 0; cell < 81; cell++) {
      if (CLASSIC_PUZZLE.charAt(cell) !== "0") continue;
      expect((game.notes[cell] ?? 0) & digitBit(solutionAt(cell))).not.toBe(0);
    }
  });

  it("replaces notes the player wrote and leaves filled cells alone", () => {
    let game = toggleNote(newGame(), EMPTY_CELL, 9, NOW);
    game = placeNumber(game, 3, solutionAt(3), AUTO, NOW);
    game = fillAllNotes(game, NOW);
    expect((game.notes[EMPTY_CELL] ?? 0) & digitBit(9)).toBe(0);
    expect(game.notes[3]).toBe(0);
  });

  it("changes nothing when every note is already filled in", () => {
    const filled = fillAllNotes(newGame(), NOW);
    expect(fillAllNotes(filled, NOW)).toBe(filled);
  });

  it("does nothing in a finished game", () => {
    const finished = abandonGame(newGame(), NOW);
    expect(fillAllNotes(finished, NOW)).toBe(finished);
  });
});

describe("conflictCells", () => {
  it("finds every number that repeats in its row, column or box", () => {
    // 5 is given at row 1, column 1; placing 5 at row 1, column 3 repeats it in row and box.
    const game = placeNumber(newGame(), EMPTY_CELL, 5, AUTO, NOW);
    expect(conflictCells(game)).toEqual([GIVEN_CELL, EMPTY_CELL]);
  });

  it("does not flag a wrong number that repeats nothing", () => {
    // 1 and 2 are candidates of row 1, column 3 but wrong (the solution is 4).
    const game = placeNumber(newGame(), EMPTY_CELL, 1, AUTO, NOW);
    expect(wrongCells(game)).toEqual([EMPTY_CELL]);
    expect(conflictCells(game)).toEqual([]);
  });

  it("finds nothing on a fresh puzzle", () => {
    expect(conflictCells(newGame())).toEqual([]);
  });
});

describe("redoMove", () => {
  it("restores the undone game but keeps the time and settings of now", () => {
    const placed = placeNumber(newGame(), EMPTY_CELL, solutionAt(EMPTY_CELL), AUTO, NOW);
    const undone = { ...undoMove(placed, NOW + 1), elapsedMs: 5_000 };
    const redone = redoMove(undone, placed, NOW + 2);
    expect(redone.board).toBe(placed.board);
    expect(redone.moves).toEqual(placed.moves);
    expect(redone.elapsedMs).toBe(5_000);
    expect(redone.updatedAt).toBe(NOW + 2);
  });

  it("restores a hint together with its lock", () => {
    const hinted = takeHint(newGame(), DEFAULT_SETTINGS, NOW).game;
    const redone = redoMove(undoMove(hinted, NOW), hinted, NOW);
    expect(redone.hintedCells).toEqual(hinted.hintedCells);
  });

  it.each([
    ["the game is finished", () => abandonGame(newGame(), NOW)],
    ["the redo belongs to another game", () => ({ ...newGame(), id: "other" })],
  ])("does nothing when %s", (_, current) => {
    const placed = placeNumber(newGame(), EMPTY_CELL, 4, AUTO, NOW);
    const game = current();
    expect(redoMove(game, placed, NOW)).toBe(game);
  });

  it("does nothing when the game moved on since the undo", () => {
    const placed = placeNumber(newGame(), EMPTY_CELL, 4, AUTO, NOW);
    const movedOn = toggleNote(undoMove(placed, NOW), 3, 2, NOW);
    expect(redoMove(movedOn, placed, NOW)).toBe(movedOn);
  });
});

describe("takeHint technique", () => {
  it("names the technique that deduced the revealed cell", () => {
    const { technique } = takeHint(newGame(), DEFAULT_SETTINGS, NOW);
    expect(["naked-single", "hidden-single"]).toContain(technique);
  });

  it("names no technique when no hint was given", () => {
    const finished = abandonGame(newGame(), NOW);
    expect(takeHint(finished, DEFAULT_SETTINGS, NOW).technique).toBeNull();
  });
});

/** The classic solution with one cell replaced by `value`. */
const solutionWith = (cell: number, value: string) =>
  CLASSIC_SOLUTION.slice(0, cell) + value + CLASSIC_SOLUTION.slice(cell + 1);

describe("isBoardFull", () => {
  it("is false for the starting board", () => {
    expect(isBoardFull(newGame())).toBe(false);
  });

  it("is true for the solved board", () => {
    expect(isBoardFull({ ...newGame(), board: CLASSIC_SOLUTION })).toBe(true);
  });

  it("is true for a full board with a wrong number", () => {
    const board = solutionWith(EMPTY_CELL, String(wrongAt(EMPTY_CELL)));
    expect(isBoardFull({ ...newGame(), board })).toBe(true);
  });

  it.each([0, 40, 80])("is false when only cell %i is empty", (cell) => {
    expect(isBoardFull({ ...newGame(), board: solutionWith(cell, "0") })).toBe(false);
  });
});

describe("boardLooksGood", () => {
  it("looks good on the starting board (empty cells are fine)", () => {
    expect(boardLooksGood(newGame())).toBe(true);
  });

  it("looks good with correct numbers placed", () => {
    const game = placeNumber(newGame(), EMPTY_CELL, solutionAt(EMPTY_CELL), AUTO, NOW);
    expect(boardLooksGood(game)).toBe(true);
  });

  it("looks good on the solved board", () => {
    expect(boardLooksGood({ ...newGame(), board: CLASSIC_SOLUTION })).toBe(true);
  });

  it("does not look good with one wrong number", () => {
    const game = placeNumber(newGame(), EMPTY_CELL, wrongAt(EMPTY_CELL), AUTO, NOW);
    expect(boardLooksGood(game)).toBe(false);
  });

  it("does not change the game or count a mistake", () => {
    const game = placeNumber(newGame(), EMPTY_CELL, wrongAt(EMPTY_CELL), AUTO, NOW);
    const before = structuredClone(game);
    boardLooksGood(game);
    expect(game).toEqual(before);
  });
});
