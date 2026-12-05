import type { CellSnapshot, GameRecord, Move, MoveType } from "@/game/types/game.types";
import type { Settings } from "@/settings/types/settings.types";
import { BOARD_SIZE, CELL_COUNT, HINTS_PER_GAME } from "@/sudoku/constants/sudoku.constants";
import { findHint } from "@/sudoku/services/solver.service";
import type { GeneratedPuzzle, Technique } from "@/sudoku/types/sudoku.types";
import { ALL_DIGITS_MASK, digitBit, PEERS, parseGrid } from "@/sudoku/utils/grid.utils";

/** What a new game is created from. */
export interface NewGameInput {
  /** `crypto.randomUUID()` in the app; fixed in tests. */
  id: string;
  /** The puzzle to play. */
  generated: GeneratedPuzzle;
  /** Local date (`YYYY-MM-DD`) for a daily puzzle, `null` for a regular game. */
  dailyDate: string | null;
  /** Settings at the start, kept as the game's snapshot. */
  settings: Settings;
  /** `Date.now()`. */
  now: number;
}

/**
 * Creates a fresh, in-progress game from a generated puzzle: the board starts as the puzzle, with
 * no notes, moves, hints or mistakes.
 *
 * @example
 * const game = createGame({ id: crypto.randomUUID(), generated, dailyDate: null, settings, now: Date.now() });
 */
export function createGame({ id, generated, dailyDate, settings, now }: NewGameInput): GameRecord {
  return {
    id,
    level: generated.level,
    isDaily: dailyDate !== null,
    dailyDate,
    puzzle: generated.puzzle,
    solution: generated.solution,
    seed: generated.seed ?? null,
    board: generated.puzzle,
    notes: new Array<number>(CELL_COUNT).fill(0),
    hintedCells: [],
    moves: [],
    status: "in_progress",
    elapsedMs: 0,
    hintsUsed: 0,
    mistakes: 0,
    wrongDigits: new Array<number>(CELL_COUNT).fill(0),
    settingsSnapshot: { ...settings },
    createdAt: now,
    updatedAt: now,
    finishedAt: null,
  };
}

/** Whether a cell is part of the original puzzle. Givens are shown bold and never change. */
export function isGivenCell(game: GameRecord, cell: number): boolean {
  return game.puzzle.charAt(cell) !== "0";
}

/** Whether no input can change a cell: givens and cells revealed by a hint. */
export function isLockedCell(game: GameRecord, cell: number): boolean {
  return isGivenCell(game, cell) || game.hintedCells.includes(cell);
}

/** The value in a cell (0 = empty). */
export function cellValue(game: GameRecord, cell: number): number {
  return Number(game.board.charAt(cell));
}

/** How many cells hold a number, e.g. for "Medium · 42/81". */
export function placedCount(game: GameRecord): number {
  let count = 0;
  for (const char of game.board) if (char !== "0") count++;
  return count;
}

/** How many of a digit are still missing on the board (9 minus how often it appears). */
export function remainingOf(game: GameRecord, digit: number): number {
  let count = 0;
  for (const char of game.board) if (Number(char) === digit) count++;
  return Math.max(0, BOARD_SIZE - count);
}

/** Hints left in this game (independent of whether hints are enabled). */
export function hintsRemaining(game: GameRecord): number {
  return Math.max(0, HINTS_PER_GAME - game.hintsUsed);
}

/** Whether a hint can be taken now: game in progress, hints enabled and at least one left. */
export function canTakeHint(game: GameRecord, settings: Settings): boolean {
  return game.status === "in_progress" && settings.hints && hintsRemaining(game) > 0;
}

/** Cells whose (player-entered) number differs from the solution. Givens and hints are always right. */
export function wrongCells(game: GameRecord): number[] {
  const cells: number[] = [];
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const value = game.board.charAt(cell);
    if (value !== "0" && value !== game.solution.charAt(cell)) cells.push(cell);
  }
  return cells;
}

/**
 * Whether every cell holds a number, right or wrong. A full board that is not the solution leaves the
 * game in progress, so the screen can tell the player that something still needs fixing.
 */
export function isBoardFull(game: GameRecord): boolean {
  return !game.board.includes("0");
}

/**
 * Whether every number on the board so far matches the solution; empty cells do not count against
 * it. Used by "Check board", which answers only yes or no: it never says which cell is wrong, counts
 * no mistake and does not change the game.
 *
 * @example
 * const result: CheckResult = boardLooksGood(game) ? "good" : "bad";
 */
export function boardLooksGood(game: GameRecord): boolean {
  return wrongCells(game).length === 0;
}

/** A move under construction: the mutable copies of board and notes plus each touched cell as it was before. */
interface Draft {
  /** Cell values being changed, 81 entries. */
  board: number[];
  /** Notes bitmasks being changed, 81 entries. */
  notes: number[];
  /** First-seen state of every touched cell, which becomes the move's undo data. */
  before: Map<number, CellSnapshot>;
}

function startDraft(game: GameRecord): Draft {
  return { board: Array.from(game.board, Number), notes: game.notes.slice(), before: new Map() };
}

function remember(draft: Draft, cell: number): void {
  if (!draft.before.has(cell)) {
    draft.before.set(cell, {
      cell,
      value: draft.board[cell] ?? 0,
      notes: draft.notes[cell] ?? 0,
    });
  }
}

function setCell(draft: Draft, cell: number, value: number, notes: number): void {
  remember(draft, cell);
  draft.board[cell] = value;
  draft.notes[cell] = notes;
}

function removeNoteFromPeers(draft: Draft, cell: number, digit: number): void {
  for (const peer of PEERS[cell] as number[]) {
    const notes = draft.notes[peer] ?? 0;
    if (notes & digitBit(digit))
      setCell(draft, peer, draft.board[peer] ?? 0, notes & ~digitBit(digit));
  }
}

function commit(
  game: GameRecord,
  draft: Draft,
  type: MoveType,
  now: number,
  extra: Partial<GameRecord> = {},
): GameRecord {
  const move: Move = { type, before: [...draft.before.values()] };
  const board = draft.board.join("");
  const completed = board === game.solution;
  return {
    ...game,
    ...extra,
    board,
    notes: draft.notes,
    moves: [...game.moves, move],
    status: completed ? "completed" : game.status,
    finishedAt: completed ? now : game.finishedAt,
    updatedAt: now,
  };
}

/** Options that change how a number is placed. */
export interface PlaceOptions {
  /** Remove the digit from the notes of the cell's row, column and box (setting "Auto-remove notes"). */
  autoRemoveNotes: boolean;
}

/**
 * Places a digit in a cell, the same for number-first and cell-first input. If the cell already holds
 * that digit, it is cleared instead. Placing also clears the cell's notes, optionally removes the
 * digit from related notes, counts a mistake when the digit differs from the solution (once per
 * wrong digit and cell, see `GameRecord.mistakes`), and completes the game when the board matches
 * the solution.
 * Returns the game unchanged for locked cells (givens, hints) or finished games.
 *
 * @param digit - 1–9.
 * @param now - `Date.now()`, stored as `updatedAt` (and `finishedAt` on completion).
 * @example
 * game = placeNumber(game, 40, 5, { autoRemoveNotes: true }, Date.now());
 */
export function placeNumber(
  game: GameRecord,
  cell: number,
  digit: number,
  options: PlaceOptions,
  now: number,
): GameRecord {
  if (game.status !== "in_progress" || isLockedCell(game, cell)) return game;
  if (!Number.isInteger(digit) || digit < 1 || digit > BOARD_SIZE) return game;
  const draft = startDraft(game);
  if (draft.board[cell] === digit) {
    setCell(draft, cell, 0, 0);
    return commit(game, draft, "clear", now);
  }
  setCell(draft, cell, digit, 0);
  if (options.autoRemoveNotes) removeNoteFromPeers(draft, cell, digit);
  const counted = game.wrongDigits[cell] ?? 0;
  const isNewMistake =
    game.solution.charAt(cell) !== String(digit) && (counted & digitBit(digit)) === 0;
  if (!isNewMistake) return commit(game, draft, "place", now);
  const wrongDigits = game.wrongDigits.slice();
  wrongDigits[cell] = counted | digitBit(digit);
  return commit(game, draft, "place", now, { mistakes: game.mistakes + 1, wrongDigits });
}

/**
 * Toggles a pencil mark for a digit in an empty cell. Returns the game unchanged for locked or
 * filled cells and finished games.
 *
 * @param digit - 1–9.
 */
export function toggleNote(game: GameRecord, cell: number, digit: number, now: number): GameRecord {
  if (game.status !== "in_progress" || isLockedCell(game, cell)) return game;
  if (!Number.isInteger(digit) || digit < 1 || digit > BOARD_SIZE) return game;
  if (cellValue(game, cell) !== 0) return game;
  const draft = startDraft(game);
  setCell(draft, cell, 0, (draft.notes[cell] ?? 0) ^ digitBit(digit));
  return commit(game, draft, "note", now);
}

/**
 * Clears the player's number and the notes of a cell. Does nothing (returns the game unchanged) on
 * given or hinted cells, on cells that are already empty, and on finished games.
 */
export function eraseCell(game: GameRecord, cell: number, now: number): GameRecord {
  if (game.status !== "in_progress" || isLockedCell(game, cell)) return game;
  if (cellValue(game, cell) === 0 && (game.notes[cell] ?? 0) === 0) return game;
  const draft = startDraft(game);
  setCell(draft, cell, 0, 0);
  return commit(game, draft, "erase", now);
}

/** Result of taking a hint: the updated game and the revealed cell (`null` when none was given). */
export interface HintResult {
  /** The game after the hint (unchanged when none was given). */
  game: GameRecord;
  /** The revealed cell (0–80), or `null` when no hint was given. */
  cell: number | null;
  /**
   * How the cell follows from the board: the technique a logical solver used, `reveal` when no
   * known technique applies, or `null` when no hint was given.
   */
  technique: Technique | "reveal" | null;
}

/**
 * Reveals the next cell a logical solver would fill (see `findHint`): it gets its solution value,
 * becomes locked and is recorded in `hintedCells`; `hintsUsed` goes up. Wrong entries are ignored
 * for the deduction. Gives nothing (`cell: null`, game unchanged) when hints are disabled, none are
 * left, or the game is finished.
 *
 * @example
 * const { game: next, cell } = takeHint(game, settings, Date.now());
 * if (cell !== null) selectCell(cell);
 */
export function takeHint(game: GameRecord, settings: Settings, now: number): HintResult {
  if (!canTakeHint(game, settings)) return { game, cell: null, technique: null };
  const hint = findHint(parseGrid(game.board), parseGrid(game.solution));
  if (!hint) return { game, cell: null, technique: null };
  const draft = startDraft(game);
  setCell(draft, hint.cell, hint.value, 0);
  if (settings.autoRemoveNotes) removeNoteFromPeers(draft, hint.cell, hint.value);
  const next = commit(game, draft, "hint", now, {
    hintedCells: [...game.hintedCells, hint.cell],
    hintsUsed: game.hintsUsed + 1,
    settingsSnapshot: { ...game.settingsSnapshot, hints: true },
  });
  return { game: next, cell: hint.cell, technique: hint.technique };
}

/**
 * Reverts the last move: the changed cells get back their exact previous values and notes, and a
 * hinted cell is unlocked again. Counters (mistakes, hints used) are not refunded. Returns the game
 * unchanged when there is nothing to undo or the game is finished.
 */
export function undoMove(game: GameRecord, now: number): GameRecord {
  const last = game.moves.at(-1);
  if (game.status !== "in_progress" || !last) return game;
  const board = Array.from(game.board, Number);
  const notes = game.notes.slice();
  for (const snapshot of last.before) {
    board[snapshot.cell] = snapshot.value;
    notes[snapshot.cell] = snapshot.notes;
  }
  const hintedCell = last.type === "hint" ? game.hintedCells.at(-1) : undefined;
  return {
    ...game,
    board: board.join(""),
    notes,
    moves: game.moves.slice(0, -1),
    hintedCells:
      hintedCell === undefined
        ? game.hintedCells
        : game.hintedCells.filter((c) => c !== hintedCell),
    updatedAt: now,
  };
}

/**
 * Adds active play time. Only in-progress games accumulate time; returns the game unchanged for a
 * zero, negative or non-finite duration.
 *
 * @param ms - Milliseconds the game screen was visible since the last call.
 */
export function addElapsed(game: GameRecord, ms: number, now: number): GameRecord {
  if (game.status !== "in_progress" || !Number.isFinite(ms) || ms <= 0) return game;
  return { ...game, elapsedMs: game.elapsedMs + Math.round(ms), updatedAt: now };
}

/** Marks an in-progress game as abandoned. Finished games are returned unchanged. */
export function abandonGame(game: GameRecord, now: number): GameRecord {
  if (game.status !== "in_progress") return game;
  return { ...game, status: "abandoned", finishedAt: now, updatedAt: now };
}

/**
 * Solves an in-progress game for the player ("Solve puzzle" in the menu): the board becomes the
 * solution, notes are cleared and the game ends as `auto_solved`, which never counts as a completion.
 * Mistakes, hints and play time stay as they were. Finished games are returned unchanged.
 *
 * @example
 * store.getState().updateGame(id, (game) => autoSolveGame(game, Date.now()));
 */
export function autoSolveGame(game: GameRecord, now: number): GameRecord {
  if (game.status !== "in_progress") return game;
  return {
    ...game,
    board: game.solution,
    notes: new Array<number>(CELL_COUNT).fill(0),
    status: "auto_solved",
    finishedAt: now,
    updatedAt: now,
  };
}

/**
 * Records settings changed during a game in its snapshot, so history shows how it was played:
 * `hints`, `showErrors` and `showConflicts` stay on once they were on at any point; the others follow the latest
 * value. Finished games and unchanged snapshots are returned as they are.
 */
export function syncSettingsSnapshot(game: GameRecord, settings: Settings): GameRecord {
  if (game.status !== "in_progress") return game;
  const snapshot: Settings = {
    hints: game.settingsSnapshot.hints || settings.hints,
    showErrors: game.settingsSnapshot.showErrors || settings.showErrors,
    showConflicts: game.settingsSnapshot.showConflicts || settings.showConflicts,
    notes: settings.notes,
    autoRemoveNotes: settings.autoRemoveNotes,
    highlightSameNumber: settings.highlightSameNumber,
    dailyLevel: settings.dailyLevel,
  };
  const unchanged = (Object.keys(snapshot) as (keyof Settings)[]).every(
    (key) => snapshot[key] === game.settingsSnapshot[key],
  );
  return unchanged ? game : { ...game, settingsSnapshot: snapshot };
}

/**
 * Starts the puzzle over ("Restart puzzle" in the menu): the board goes back to the starting
 * numbers, and notes, hinted cells and the undo history are cleared. Play time, mistakes and hints
 * used are kept, so a restart never improves a result. Returns the game unchanged when it is
 * finished or nothing was changed yet.
 *
 * @example
 * store.getState().updateGame(id, (game) => restartGame(game, Date.now()));
 */
export function restartGame(game: GameRecord, now: number): GameRecord {
  if (game.status !== "in_progress") return game;
  const untouched =
    game.board === game.puzzle && game.moves.length === 0 && game.notes.every((m) => m === 0);
  if (untouched) return game;
  return {
    ...game,
    board: game.puzzle,
    notes: new Array<number>(CELL_COUNT).fill(0),
    hintedCells: [],
    moves: [],
    updatedAt: now,
  };
}

/** The digits (as a bitmask) that no peer of a cell holds on the board. */
function candidatesOf(board: readonly number[], cell: number): number {
  let mask = ALL_DIGITS_MASK;
  for (const peer of PEERS[cell] as number[]) {
    const value = board[peer] ?? 0;
    if (value) mask &= ~digitBit(value);
  }
  return mask;
}

/**
 * Fills in every possible pencil mark ("Fill in all notes" in the menu): each empty cell gets the
 * digits no number in its row, column or box rules out, replacing the notes it had. It is one move,
 * so a single undo takes it back. Returns the game unchanged when the notes already match or the
 * game is finished.
 *
 * @example
 * store.getState().updateGame(id, (game) => fillAllNotes(game, Date.now()));
 */
export function fillAllNotes(game: GameRecord, now: number): GameRecord {
  if (game.status !== "in_progress") return game;
  const draft = startDraft(game);
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    if (draft.board[cell] !== 0) continue;
    const mask = candidatesOf(draft.board, cell);
    if (draft.notes[cell] !== mask) setCell(draft, cell, 0, mask);
  }
  if (draft.before.size === 0) return game;
  return commit(game, draft, "note", now);
}

/**
 * Cells whose number repeats in their row, column or box (option "Show conflicts"). Unlike
 * {@link wrongCells} it never compares with the solution, so it reveals only what the board already
 * shows. Both cells of a repetition are returned, givens included, in board order.
 */
export function conflictCells(game: GameRecord): number[] {
  const board = Array.from(game.board, Number);
  const cells: number[] = [];
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const value = board[cell] ?? 0;
    if (value && (PEERS[cell] as number[]).some((peer) => board[peer] === value)) cells.push(cell);
  }
  return cells;
}

/** Whether two games show the same board, notes, hinted cells and undo history length. */
function samePosition(a: GameRecord, b: GameRecord): boolean {
  return (
    a.board === b.board &&
    a.moves.length === b.moves.length &&
    a.hintedCells.length === b.hintedCells.length &&
    a.hintedCells.every((cell, i) => b.hintedCells[i] === cell) &&
    a.notes.every((mask, i) => b.notes[i] === mask)
  );
}

/**
 * Redoes the last undone move: `undone` is the game as it was right before that undo. The board,
 * notes, hinted cells, undo history and counters come back from it, while play time and the
 * settings snapshot stay as they are now. Redo only exists in the running session; any other move
 * makes it impossible. Returns `current` unchanged when it is finished, belongs to another game, or
 * no longer is exactly the position the undo produced.
 *
 * @param undone - The game as it was before the undo being redone.
 * @example
 * const redoStack = [gameBeforeUndo];
 * game = redoMove(game, redoStack.pop(), Date.now());
 */
export function redoMove(current: GameRecord, undone: GameRecord, now: number): GameRecord {
  if (current.status !== "in_progress" || undone.id !== current.id) return current;
  if (!samePosition(undoMove(undone, now), current)) return current;
  return {
    ...undone,
    elapsedMs: current.elapsedMs,
    settingsSnapshot: current.settingsSnapshot,
    updatedAt: now,
  };
}
