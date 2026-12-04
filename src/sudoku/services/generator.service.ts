import {
  CELL_COUNT,
  MAX_GENERATION_ATTEMPTS,
  MIN_GIVENS,
} from "@/sudoku/constants/sudoku.constants";
import { GenerationFailedError } from "@/sudoku/errors/sudoku.errors";
import { countSolutions, ratePuzzle, solveLogically } from "@/sudoku/services/solver.service";
import type { GeneratedPuzzle, Grid, Level, Rng } from "@/sudoku/types/sudoku.types";
import { PEERS, serializeGrid } from "@/sudoku/utils/grid.utils";
import { createRng, shuffled } from "@/sudoku/utils/prng.utils";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const CELLS = Array.from({ length: CELL_COUNT }, (_, i) => i);

/**
 * Creates a random, completely filled, valid board. The same `rng` sequence always gives the same
 * board.
 */
export function generateSolution(rng: Rng): Grid {
  const values = new Array<number>(CELL_COUNT).fill(0);
  const fill = (cell: number): boolean => {
    if (cell === CELL_COUNT) return true;

    for (const digit of shuffled(DIGITS, rng)) {
      if ((PEERS[cell] as number[]).some((peer) => values[peer] === digit)) continue;
      values[cell] = digit;
      if (fill(cell + 1)) return true;
    }

    values[cell] = 0;

    return false;
  };
  fill(0);

  return values;
}

/**
 * Digs a puzzle out of a full board for a level: cells are removed in random order as long as the
 * puzzle stays solvable by logic with techniques up to that level (which also guarantees a unique
 * solution) and keeps at least `MIN_GIVENS[level]` givens. Returns the puzzle and its rating; the
 * rating can be below the requested level when no harder technique ended up being needed.
 */
function digPuzzle(solution: Grid, level: Level, rng: Rng): { puzzle: Grid; rating: Level | null } {
  const puzzle = solution.slice();
  let givens = CELL_COUNT;

  for (const cell of shuffled(CELLS, rng)) {
    if (givens <= MIN_GIVENS[level]) break;
    const value = puzzle[cell] as number;
    puzzle[cell] = 0;

    if (ratePuzzle(puzzle, level) === null) {
      puzzle[cell] = value;
    } else {
      givens--;
    }
  }

  return { puzzle, rating: ratePuzzle(puzzle) };
}

/**
 * Whether a dug puzzle is fair: an independent search finds exactly one solution, and logical
 * solving reaches that same full board. Logical solvability alone already implies this when every
 * technique is sound; checking it again means a faulty technique can never ship an unfair puzzle.
 */
function isVerified(puzzle: Grid, solution: Grid): boolean {
  if (countSolutions(puzzle, 2) !== 1) return false;
  const { solved, grid } = solveLogically(puzzle);
  return solved && serializeGrid(grid) === serializeGrid(solution);
}

/**
 * Generates a puzzle of exactly the requested level with exactly one solution. Deterministic: the same
 * level and seed always give the same puzzle (for the same engine version). Every returned puzzle
 * is verified: exactly one solution (by independent search), equal to the returned `solution`, and
 * reachable by logic alone. Can take a while for
 * Expert, so run it in the generator worker, never on the UI thread.
 *
 * @param seed - 32-bit seed for the random choices; stored as metadata on the result.
 * @throws {GenerationFailedError} when no puzzle of the level was found within
 *   `MAX_GENERATION_ATTEMPTS` attempts.
 * @example
 * const { puzzle, solution } = generatePuzzle("medium", randomSeed());
 */
export function generatePuzzle(level: Level, seed: number): GeneratedPuzzle {
  const rng = createRng(seed);

  for (let attempt = 0; attempt < MAX_GENERATION_ATTEMPTS; attempt++) {
    const solution = generateSolution(rng);
    const { puzzle, rating } = digPuzzle(solution, level, rng);

    if (rating === level && isVerified(puzzle, solution)) {
      return { level, puzzle: serializeGrid(puzzle), solution: serializeGrid(solution), seed };
    }
  }

  throw new GenerationFailedError(level);
}
