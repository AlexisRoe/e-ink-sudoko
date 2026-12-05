import {
  GAME_STATUSES,
  MAX_ELAPSED_MS,
  MAX_MOVES,
  MOVE_TYPES,
} from "@/game/constants/game.constants";
import type { CellSnapshot, GameRecord, GameStatus, Move, MoveType } from "@/game/types/game.types";
import { migrateSettings, parseSettings } from "@/settings/schema/settings.schema";
import {
  hasExactKeys,
  isDateKey,
  isIntegerInRange,
  isPlainObject,
  isTimestamp,
  isUuid,
} from "@/shared/utils/validation.utils";
import { CELL_COUNT, LEVELS } from "@/sudoku/constants/sudoku.constants";
import { hasUniqueSolution } from "@/sudoku/services/solver.service";
import type { Level } from "@/sudoku/types/sudoku.types";
import { digitBit, isPuzzleString, isSolutionOf } from "@/sudoku/utils/grid.utils";

const GAME_KEYS = [
  "id",
  "level",
  "isDaily",
  "dailyDate",
  "puzzle",
  "solution",
  "seed",
  "board",
  "notes",
  "hintedCells",
  "moves",
  "status",
  "elapsedMs",
  "hintsUsed",
  "mistakes",
  "wrongDigits",
  "settingsSnapshot",
  "createdAt",
  "updatedAt",
  "finishedAt",
] as const;

const NOTES_MASK_MAX = 0x1ff;

/** The schema version that added `wrongDigits`; older records get none counted. */
const WRONG_DIGITS_ADDED_IN = 4;

function isCell(value: unknown): value is number {
  return isIntegerInRange(value, 0, CELL_COUNT - 1);
}

function parseSnapshot(value: unknown): CellSnapshot | null {
  if (!isPlainObject(value) || !hasExactKeys(value, ["cell", "value", "notes"])) return null;

  const { cell, value: digit, notes } = value;

  if (
    !isCell(cell) ||
    !isIntegerInRange(digit, 0, 9) ||
    !isIntegerInRange(notes, 0, NOTES_MASK_MAX)
  ) {
    return null;
  }

  return { cell, value: digit, notes };
}

function parseMove(value: unknown): Move | null {
  if (!isPlainObject(value) || !hasExactKeys(value, ["type", "before"])) return null;
  if (!MOVE_TYPES.includes(value.type as MoveType)) return null;
  if (!Array.isArray(value.before) || value.before.length > CELL_COUNT) return null;

  const before: CellSnapshot[] = [];

  for (const entry of value.before) {
    const snapshot = parseSnapshot(entry);
    if (!snapshot) return null;
    before.push(snapshot);
  }

  return { type: value.type as MoveType, before };
}

function parseNotes(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length !== CELL_COUNT) return null;

  return value.every((mask) => isIntegerInRange(mask, 0, NOTES_MASK_MAX)) ? value.slice() : null;
}

/** Bits set in a digit mask. */
function bitCount(mask: number): number {
  let count = 0;
  for (let rest = mask; rest > 0; rest >>= 1) count += rest & 1;
  return count;
}

/** Valid counted wrong digits never include the solution's digit and never outnumber the mistakes. */
function parseWrongDigits(value: unknown, solution: string, mistakes: number): number[] | null {
  const masks = parseNotes(value);
  if (!masks) return null;

  let counted = 0;
  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const mask = masks[cell] ?? 0;
    if (mask & digitBit(Number(solution.charAt(cell)))) return null;
    counted += bitCount(mask);
  }

  return counted <= mistakes ? masks : null;
}

/**
 * Validates an untrusted game record (from IndexedDB or an import file) against the allowlist of
 * concept §4.1. Returns a clean copy, or `null` when anything is off: unknown or missing keys,
 * wrong types, out-of-range numbers, malformed boards, a solution that does not solve the puzzle (or,
 * for a game in progress, a puzzle with more than one solution), changed givens, hints on wrong
 * cells, or a status that contradicts the board.
 *
 * @example
 * const games = rows.map(parseGameRecord).filter((game) => game !== null);
 */
export function parseGameRecord(value: unknown): GameRecord | null {
  if (!isPlainObject(value) || !hasExactKeys(value, GAME_KEYS)) return null;

  const v = value;
  if (!isUuid(v.id) || !LEVELS.includes(v.level as Level)) return null;
  if (typeof v.isDaily !== "boolean") return null;
  if (v.isDaily ? !isDateKey(v.dailyDate) : v.dailyDate !== null) return null;
  if (!isPuzzleString(v.puzzle) || typeof v.solution !== "string") return null;
  if (!isSolutionOf(v.puzzle, v.solution)) return null;
  if (v.seed !== null && !isIntegerInRange(v.seed, 0, 0xffffffff)) return null;

  const puzzle = v.puzzle;
  const solution = v.solution;
  if (!isPuzzleString(v.board)) return null;

  const board = v.board;

  for (let cell = 0; cell < CELL_COUNT; cell++) {
    const given = puzzle.charAt(cell);
    if (given !== "0" && board.charAt(cell) !== given) return null;
  }

  const notes = parseNotes(v.notes);
  if (!notes) return null;

  if (!Array.isArray(v.hintedCells) || v.hintedCells.length > CELL_COUNT) return null;

  const hintedCells: number[] = [];

  for (const cell of v.hintedCells) {
    if (!isCell(cell) || hintedCells.includes(cell)) return null;
    if (puzzle.charAt(cell) !== "0" || board.charAt(cell) !== solution.charAt(cell)) return null;
    hintedCells.push(cell);
  }

  if (!Array.isArray(v.moves) || v.moves.length > MAX_MOVES) return null;

  const moves: Move[] = [];

  for (const entry of v.moves) {
    const move = parseMove(entry);
    if (!move) return null;
    moves.push(move);
  }

  if (!GAME_STATUSES.includes(v.status as GameStatus)) return null;

  const status = v.status as GameStatus;
  if (!isIntegerInRange(v.elapsedMs, 0, MAX_ELAPSED_MS)) return null;
  if (!isIntegerInRange(v.hintsUsed, 0, CELL_COUNT) || v.hintsUsed < hintedCells.length)
    return null;
  if (!isIntegerInRange(v.mistakes, 0, Number.MAX_SAFE_INTEGER)) return null;

  const wrongDigits = parseWrongDigits(v.wrongDigits, solution, v.mistakes);
  if (!wrongDigits) return null;

  const settingsSnapshot = parseSettings(v.settingsSnapshot);
  if (!settingsSnapshot) return null;

  if (!isTimestamp(v.createdAt) || !isTimestamp(v.updatedAt) || v.updatedAt < v.createdAt) {
    return null;
  }

  if (status === "in_progress" ? v.finishedAt !== null : !isTimestamp(v.finishedAt)) return null;
  // Only a game still to be played needs a fair puzzle; checking finished games too would slow
  // down every app start with a long history.
  if (status === "in_progress" && !hasUniqueSolution(puzzle, solution)) return null;
  if ((status === "completed" || status === "auto_solved") && board !== solution) return null;

  return {
    id: v.id,
    level: v.level as Level,
    isDaily: v.isDaily,
    dailyDate: v.isDaily ? (v.dailyDate as string) : null,
    puzzle,
    solution,
    seed: v.seed as number | null,
    board,
    notes,
    hintedCells,
    moves,
    status,
    elapsedMs: v.elapsedMs,
    hintsUsed: v.hintsUsed,
    mistakes: v.mistakes,
    wrongDigits,
    settingsSnapshot,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
    finishedAt: v.finishedAt as number | null,
  };
}

/**
 * Brings a game record saved or exported by an older schema version up to the current shape (its
 * settings snapshot gains the settings added since; records from before version 4 get no counted
 * wrong digits). The result is still untrusted and must go through {@link parseGameRecord}; anything
 * that is not a plain object is returned unchanged.
 *
 * @param fromVersion - The `SCHEMA_VERSION` the record was saved or exported with.
 */
export function migrateGameRecord(value: unknown, fromVersion: number): unknown {
  if (!isPlainObject(value)) return value;
  const migrated = {
    ...value,
    settingsSnapshot: migrateSettings(value.settingsSnapshot, fromVersion),
  };
  if (fromVersion < WRONG_DIGITS_ADDED_IN) {
    return { ...migrated, wrongDigits: new Array<number>(CELL_COUNT).fill(0) };
  }
  return migrated;
}
