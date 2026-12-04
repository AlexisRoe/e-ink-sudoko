import { act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { makeGame, TEST_NOW } from "@/game/fixtures/game.fixtures";
import { useGame } from "@/game/hooks/use-game.hook";
import { CLASSIC_SOLUTION } from "@/sudoku/fixtures/sudoku.fixtures";
import { renderAppHook } from "@/test/app-test.utils";

/** An empty cell of the classic puzzle and its solution digit. */
const LAST_CELL = 2;
const LAST_DIGIT = Number(CLASSIC_SOLUTION[LAST_CELL]);
/** Play time before the test starts, and the time spent before the final move. */
const PLAYED_MS = 60_000;
const THINKING_MS = 5_000;

/** An in-progress game whose only empty cell is `LAST_CELL`. */
function oneCellLeft() {
  const board = [...CLASSIC_SOLUTION].map((d, cell) => (cell === LAST_CELL ? "0" : d)).join("");
  return makeGame({ board, elapsedMs: PLAYED_MS });
}

describe("useGame", () => {
  beforeEach(() => {
    // Only the clock is faked: IndexedDB and React still need real timers.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(TEST_NOW);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("counts the play time before the move that solves the puzzle", async () => {
    const game = oneCellLeft();
    const { result, services } = await renderAppHook(() => useGame(game.id), { games: [game] });
    vi.setSystemTime(TEST_NOW + THINKING_MS);
    act(() => result.current.pressDigit(LAST_DIGIT));
    act(() => result.current.pressCell(LAST_CELL));
    const saved = services.games.getState().games[game.id];
    expect(saved?.status).toBe("completed");
    expect(saved?.elapsedMs).toBe(PLAYED_MS + THINKING_MS);
  });

  it("counts the play time before a hint that solves the puzzle", async () => {
    const game = oneCellLeft();
    const { result, services } = await renderAppHook(() => useGame(game.id), { games: [game] });
    vi.setSystemTime(TEST_NOW + THINKING_MS);
    act(() => result.current.hint());
    const saved = services.games.getState().games[game.id];
    expect(saved?.status).toBe("completed");
    expect(saved?.elapsedMs).toBe(PLAYED_MS + THINKING_MS);
  });

  it("counts the play time before a move that changes nothing", async () => {
    const game = makeGame({ elapsedMs: PLAYED_MS });
    const { result, services } = await renderAppHook(() => useGame(game.id), { games: [game] });
    vi.setSystemTime(TEST_NOW + THINKING_MS);
    act(() => result.current.undo());
    expect(services.games.getState().games[game.id]?.elapsedMs).toBe(PLAYED_MS + THINKING_MS);
  });

  it.each([
    ["abandoning", "abandon", "abandoned"],
    ["solving automatically", "solve", "auto_solved"],
  ] as const)("counts the play time before %s the game", async (_, action, status) => {
    const game = makeGame({ elapsedMs: PLAYED_MS });
    const { result, services } = await renderAppHook(() => useGame(game.id), { games: [game] });
    vi.setSystemTime(TEST_NOW + THINKING_MS);
    act(() => result.current[action]());
    const saved = services.games.getState().games[game.id];
    expect(saved?.status).toBe(status);
    expect(saved?.elapsedMs).toBe(PLAYED_MS + THINKING_MS);
  });

  it("does not count time for a game that is already finished", async () => {
    const game = makeGame({ status: "abandoned", finishedAt: TEST_NOW, elapsedMs: PLAYED_MS });
    const { result, services } = await renderAppHook(() => useGame(game.id), { games: [game] });
    vi.setSystemTime(TEST_NOW + THINKING_MS);
    act(() => result.current.solve());
    const saved = services.games.getState().games[game.id];
    expect(saved?.status).toBe("abandoned");
    expect(saved?.elapsedMs).toBe(PLAYED_MS);
  });

  describe("keyboard input", () => {
    /** An empty cell of the classic puzzle, and a given one. */
    const EMPTY_CELL = 2;
    const GIVEN_CELL = 0;

    it("selects a cell without changing it or opening the number modal", async () => {
      const game = makeGame();
      const { result, services } = await renderAppHook(() => useGame(game.id), { games: [game] });
      act(() => result.current.selectCell(EMPTY_CELL));
      expect(result.current.selectedCell).toBe(EMPTY_CELL);
      expect(result.current.modalCell).toBeNull();
      expect(services.games.getState().games[game.id]?.board).toBe(game.board);
    });

    it("types a digit into the selected cell", async () => {
      const game = makeGame();
      const { result } = await renderAppHook(() => useGame(game.id), { games: [game] });
      act(() => result.current.selectCell(EMPTY_CELL));
      act(() => result.current.typeDigit(7));
      expect(result.current.values[EMPTY_CELL]).toBe(7);
    });

    it("types a note instead in notes mode", async () => {
      const game = makeGame();
      const { result } = await renderAppHook(() => useGame(game.id), { games: [game] });
      act(() => result.current.toggleNotesMode());
      act(() => result.current.selectCell(EMPTY_CELL));
      act(() => result.current.typeDigit(7));
      expect(result.current.values[EMPTY_CELL]).toBe(0);
      expect(result.current.visibleNotes?.[EMPTY_CELL]).toBe(1 << 6);
    });

    it.each([
      ["no cell is selected", null],
      ["the selected cell is a given", GIVEN_CELL],
    ])("types nothing when %s", async (_, cell) => {
      const game = makeGame();
      const { result, services } = await renderAppHook(() => useGame(game.id), { games: [game] });
      if (cell !== null) act(() => result.current.selectCell(cell));
      act(() => result.current.typeDigit(7));
      expect(services.games.getState().games[game.id]?.board).toBe(game.board);
    });

    it("types nothing into a finished game", async () => {
      const game = makeGame({ status: "abandoned", finishedAt: TEST_NOW });
      const { result, services } = await renderAppHook(() => useGame(game.id), { games: [game] });
      act(() => result.current.selectCell(EMPTY_CELL));
      act(() => result.current.typeDigit(7));
      expect(services.games.getState().games[game.id]?.board).toBe(game.board);
    });

    it.each([0, 10, 1.5, Number.NaN])("ignores the invalid digit %s", async (digit) => {
      const game = makeGame();
      const { result, services } = await renderAppHook(() => useGame(game.id), { games: [game] });
      act(() => result.current.selectCell(EMPTY_CELL));
      act(() => result.current.typeDigit(digit));
      expect(services.games.getState().games[game.id]?.board).toBe(game.board);
    });

    it.each([-1, 81, 2.5])("ignores selecting the invalid cell %s", async (cell) => {
      const game = makeGame();
      const { result } = await renderAppHook(() => useGame(game.id), { games: [game] });
      act(() => result.current.selectCell(cell));
      expect(result.current.selectedCell).toBeNull();
    });
  });

  describe("restart, fill notes, conflicts, redo and hint technique", () => {
    const EMPTY_CELL = 2;
    const SOLUTION_DIGIT = Number(CLASSIC_SOLUTION[EMPTY_CELL]);

    it("restarts the puzzle from the starting numbers, keeping play time and mistakes", async () => {
      const game = makeGame({ elapsedMs: PLAYED_MS });
      const { result, services } = await renderAppHook(() => useGame(game.id), { games: [game] });
      act(() => result.current.selectCell(EMPTY_CELL));
      act(() => result.current.typeDigit(SOLUTION_DIGIT === 9 ? 1 : 9));
      vi.setSystemTime(TEST_NOW + THINKING_MS);
      act(() => result.current.restart());
      const saved = services.games.getState().games[game.id];
      expect(saved?.board).toBe(game.puzzle);
      expect(saved?.mistakes).toBe(1);
      expect(saved?.elapsedMs).toBe(PLAYED_MS + THINKING_MS);
      expect(result.current.canUndo).toBe(false);
    });

    it("fills in all notes as one move that a single undo takes back", async () => {
      const game = makeGame();
      const { result } = await renderAppHook(() => useGame(game.id), { games: [game] });
      expect(result.current.canFillNotes).toBe(true);
      act(() => result.current.fillNotes());
      expect(result.current.visibleNotes?.[EMPTY_CELL]).not.toBe(0);
      act(() => result.current.undo());
      expect(result.current.visibleNotes?.every((mask) => mask === 0)).toBe(true);
    });

    it("offers no note filling while the Notes setting is off", async () => {
      const game = makeGame();
      const { result, services } = await renderAppHook(() => useGame(game.id), {
        games: [game],
        settings: { notes: false },
      });
      expect(result.current.canFillNotes).toBe(false);
      act(() => result.current.fillNotes());
      expect(services.games.getState().games[game.id]?.moves).toHaveLength(0);
    });

    it("marks repeated numbers only while Show conflicts is on", async () => {
      const game = makeGame();
      const off = await renderAppHook(() => useGame(game.id), { games: [game] });
      act(() => off.result.current.selectCell(EMPTY_CELL));
      act(() => off.result.current.typeDigit(5));
      expect(off.result.current.conflicts.size).toBe(0);

      const on = await renderAppHook(() => useGame(game.id), {
        games: [game],
        settings: { showConflicts: true },
      });
      act(() => on.result.current.selectCell(EMPTY_CELL));
      act(() => on.result.current.typeDigit(5));
      expect([...on.result.current.conflicts]).toEqual([0, EMPTY_CELL]);
    });

    it("redoes an undone move and forgets the redo after another move", async () => {
      const game = makeGame();
      const { result } = await renderAppHook(() => useGame(game.id), { games: [game] });
      act(() => result.current.selectCell(EMPTY_CELL));
      act(() => result.current.typeDigit(SOLUTION_DIGIT));
      expect(result.current.canRedo).toBe(false);
      act(() => result.current.undo());
      expect(result.current.values[EMPTY_CELL]).toBe(0);
      expect(result.current.canRedo).toBe(true);
      act(() => result.current.redo());
      expect(result.current.values[EMPTY_CELL]).toBe(SOLUTION_DIGIT);
      act(() => result.current.undo());
      act(() => result.current.selectCell(3));
      act(() => result.current.typeDigit(Number(CLASSIC_SOLUTION[3])));
      expect(result.current.canRedo).toBe(false);
      act(() => result.current.redo());
      expect(result.current.values[EMPTY_CELL]).toBe(0);
    });

    it("redoes several undone moves in order", async () => {
      const game = makeGame();
      const { result } = await renderAppHook(() => useGame(game.id), { games: [game] });
      act(() => result.current.selectCell(EMPTY_CELL));
      act(() => result.current.typeDigit(SOLUTION_DIGIT));
      act(() => result.current.selectCell(3));
      act(() => result.current.typeDigit(Number(CLASSIC_SOLUTION[3])));
      act(() => result.current.undo());
      act(() => result.current.undo());
      act(() => result.current.redo());
      expect(result.current.values[EMPTY_CELL]).toBe(SOLUTION_DIGIT);
      expect(result.current.values[3]).toBe(0);
      act(() => result.current.redo());
      expect(result.current.values[3]).toBe(Number(CLASSIC_SOLUTION[3]));
      expect(result.current.canRedo).toBe(false);
    });

    it("names the technique of the last hint until the next move", async () => {
      const game = makeGame();
      const { result } = await renderAppHook(() => useGame(game.id), { games: [game] });
      expect(result.current.hintTechnique).toBeNull();
      act(() => result.current.hint());
      expect(result.current.hintTechnique).toMatch(/single/);
      act(() => result.current.undo());
      expect(result.current.hintTechnique).toBeNull();
    });
  });
});
