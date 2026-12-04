import { CELL_COUNT, TECHNIQUE_LEVEL, TECHNIQUES } from "@/sudoku/constants/sudoku.constants";
import { TECHNIQUE_FINDERS } from "@/sudoku/services/techniques.service";
import type {
  CandidateState,
  Grid,
  Level,
  LogicalSolveResult,
  Placement,
  SolveStep,
  Technique,
} from "@/sudoku/types/sudoku.types";
import {
  ALL_DIGITS_MASK,
  bitCount,
  digitBit,
  digitsOf,
  isConsistent,
  isSolutionOf,
  PEERS,
  parseGrid,
} from "@/sudoku/utils/grid.utils";

/**
 * Builds the solver state for a board: each empty cell gets every digit not yet used by its peers.
 * Pencil marks the player made are not considered; the solver always starts from full candidates.
 */
export function createCandidateState(grid: Grid): CandidateState {
  const values = grid.slice();
  const candidates = values.map((value, cell) => {
    if (value !== 0) return 0;
    let mask = ALL_DIGITS_MASK;
    for (const peer of PEERS[cell] as number[]) {
      const peerValue = values[peer] ?? 0;
      if (peerValue !== 0) mask &= ~digitBit(peerValue);
    }
    return mask;
  });
  return { values, candidates };
}

/**
 * Returns the state after a deduction: a placement fills the cell and removes the digit from its
 * peers' candidates; eliminations remove candidates. The input state is left untouched.
 */
export function applyStep(state: CandidateState, step: SolveStep): CandidateState {
  const values = state.values.slice();
  const candidates = state.candidates.slice();
  if (step.placement) {
    const { cell, value } = step.placement;
    values[cell] = value;
    candidates[cell] = 0;
    for (const peer of PEERS[cell] as number[]) {
      candidates[peer] = (candidates[peer] ?? 0) & ~digitBit(value);
    }
  }
  for (const { cell, value } of step.eliminations) {
    candidates[cell] = (candidates[cell] ?? 0) & ~digitBit(value);
  }
  return { values, candidates };
}

/**
 * Finds the easiest deduction possible on the board, trying techniques from easiest to hardest.
 * Returns `null` when none of the allowed techniques make progress.
 *
 * @param allowed - Techniques to try, in order; defaults to all known techniques.
 */
export function findNextStep(
  state: CandidateState,
  allowed: readonly Technique[] = TECHNIQUES,
): SolveStep | null {
  for (const technique of allowed) {
    const step = TECHNIQUE_FINDERS[technique](state);
    if (step) return step;
  }
  return null;
}

function hasContradiction(state: CandidateState): boolean {
  return state.values.some((value, cell) => value === 0 && state.candidates[cell] === 0);
}

function techniquesUpTo(level: Level): Technique[] {
  const order: readonly Level[] = ["beginner", "medium", "expert"];
  const max = order.indexOf(level);
  return TECHNIQUES.filter((technique) => order.indexOf(TECHNIQUE_LEVEL[technique]) <= max);
}

/**
 * Solves a board the way a person would, by repeatedly applying the easiest available deduction.
 * Returns whether it got to the end, the board as far as it got, and the hardest technique needed.
 * A board solved this way has exactly one solution, because every deduction is sound.
 *
 * @param ceiling - Only use techniques up to this level (default: all), e.g. to check that a
 *   puzzle stays within Beginner.
 * @example
 * const { solved, hardest } = solveLogically(parseGrid(puzzle));
 */
export function solveLogically(grid: Grid, ceiling: Level = "expert"): LogicalSolveResult {
  const allowed = techniquesUpTo(ceiling);
  let state = createCandidateState(grid);
  const steps: SolveStep[] = [];
  let hardestIndex = -1;
  if (!isConsistent(grid)) {
    return { solved: false, grid: state.values, hardest: null, steps };
  }
  while (state.values.includes(0)) {
    if (hasContradiction(state)) break;
    const step = findNextStep(state, allowed);
    if (!step) break;
    steps.push(step);
    hardestIndex = Math.max(hardestIndex, TECHNIQUES.indexOf(step.technique));
    state = applyStep(state, step);
  }
  return {
    solved: !state.values.includes(0) && isConsistent(state.values),
    grid: state.values,
    hardest: hardestIndex >= 0 ? (TECHNIQUES[hardestIndex] as Technique) : null,
    steps,
  };
}

/**
 * Rates a puzzle: the level of the hardest technique needed to solve it with logic alone. Returns
 * `null` when the puzzle cannot be solved with the known techniques (or has no unique solution).
 *
 * @param ceiling - Give up (return `null`) as soon as a technique above this level would be needed.
 * @example
 * ratePuzzle(parseGrid(game.puzzle)); // "medium"
 */
export function ratePuzzle(grid: Grid, ceiling: Level = "expert"): Level | null {
  const result = solveLogically(grid, ceiling);
  if (!result.solved) return null;
  return result.hardest ? TECHNIQUE_LEVEL[result.hardest] : "beginner";
}

/**
 * Counts the solutions of a board by search, stopping as soon as `limit` is reached. Use
 * `countSolutions(grid, 2) === 1` to check that a puzzle has exactly one solution.
 *
 * @param limit - Stop counting at this many solutions (default 2).
 */
export function countSolutions(grid: Grid, limit = 2): number {
  if (!isConsistent(grid)) return 0;
  const values = grid.slice();
  let count = 0;
  const search = (): void => {
    let bestCell = -1;
    let bestMask = 0;
    let bestCount = 10;
    for (let cell = 0; cell < CELL_COUNT; cell++) {
      if (values[cell] !== 0) continue;
      let mask = ALL_DIGITS_MASK;
      for (const peer of PEERS[cell] as number[]) {
        const peerValue = values[peer] ?? 0;
        if (peerValue !== 0) mask &= ~digitBit(peerValue);
      }
      const options = bitCount(mask);
      if (options < bestCount) {
        bestCell = cell;
        bestMask = mask;
        bestCount = options;
        if (options <= 1) break;
      }
    }
    if (bestCell === -1) {
      count++;
      return;
    }
    for (const digit of digitsOf(bestMask)) {
      values[bestCell] = digit;
      search();
      if (count >= limit) break;
    }
    values[bestCell] = 0;
  };
  search();
  return count;
}

/**
 * Whether `solution` is the one and only solution of `puzzle` (both 81-character board strings),
 * which is what makes a puzzle fair: the player can deduce it, and completing the board always ends
 * the game. Use it to check puzzles and games from untrusted sources (worker replies, storage,
 * import files); malformed strings give `false`.
 *
 * @example
 * if (!hasUniqueSolution(stored.puzzle, stored.solution)) return null;
 */
export function hasUniqueSolution(puzzle: string, solution: string): boolean {
  return isSolutionOf(puzzle, solution) && countSolutions(parseGrid(puzzle), 2) === 1;
}

/**
 * Finds the unique solution of a puzzle by search. Returns `null` when the puzzle has no solution or
 * more than one.
 */
export function solveUnique(grid: Grid): Grid | null {
  if (countSolutions(grid, 2) !== 1) return null;
  const values = grid.slice();
  const fill = (): boolean => {
    const cell = values.indexOf(0);
    if (cell === -1) return true;
    for (let digit = 1; digit <= 9; digit++) {
      if ((PEERS[cell] as number[]).some((peer) => values[peer] === digit)) continue;
      values[cell] = digit;
      if (fill()) return true;
    }
    values[cell] = 0;
    return false;
  };
  return fill() ? values : null;
}

/** The cell a hint reveals, its correct value, and the technique that deduces it. */
export interface Hint extends Placement {
  /** Technique that deduces the cell; `reveal` when no known technique applies and the solution value is revealed instead. */
  technique: Technique | "reveal";
}

/**
 * Finds the cell a logical solver would fill next on the player's board: the easiest deduction.
 * Only givens and correct entries count; wrong entries are treated as empty, so the hint may
 * replace a wrong number. Returns `null` when the board is already complete and correct.
 * When the known techniques get stuck (not the case for generated puzzles), the hint reveals the
 * empty cell with the fewest candidates instead, so a hint never fails.
 *
 * @param board - The current board (givens and player entries).
 * @param solution - The puzzle's solution.
 * @example
 * const hint = findHint(board, parseGrid(game.solution));
 * if (hint) placeHint(hint.cell, hint.value);
 */
export function findHint(board: Grid, solution: Grid): Hint | null {
  const trusted = board.map((value, cell) => (value === solution[cell] ? value : 0));
  let state = createCandidateState(trusted);
  while (state.values.includes(0)) {
    const step = findNextStep(state);
    if (!step) break;
    if (step.placement) {
      return { ...step.placement, technique: step.technique };
    }
    state = applyStep(state, step);
  }
  let best = -1;
  let bestCount = 10;
  state.values.forEach((value, cell) => {
    const count = bitCount(state.candidates[cell] ?? 0);
    if (value === 0 && count < bestCount) {
      best = cell;
      bestCount = count;
    }
  });
  if (best === -1) return null;
  return { cell: best, value: solution[best] as number, technique: "reveal" };
}
