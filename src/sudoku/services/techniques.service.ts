import { BOARD_SIZE } from "@/sudoku/constants/sudoku.constants";
import type {
  CandidateState,
  Elimination,
  SolveStep,
  Technique,
} from "@/sudoku/types/sudoku.types";
import {
  BOXES,
  bitCount,
  boxOf,
  COLS,
  colOf,
  digitBit,
  digitsOf,
  isPeer,
  PEERS,
  ROWS,
  rowOf,
  UNITS,
} from "@/sudoku/utils/grid.utils";

/**
 * A solving technique: looks at the board and returns the first deduction it can make, or `null` when
 * the technique finds nothing. Techniques never return a step without progress (an elimination step
 * always removes at least one candidate that is still present).
 */
export type TechniqueFinder = (state: CandidateState) => SolveStep | null;

function hasCandidate(state: CandidateState, cell: number, digit: number): boolean {
  return state.values[cell] === 0 && ((state.candidates[cell] ?? 0) & digitBit(digit)) !== 0;
}

function emptyCells(state: CandidateState, cells: readonly number[]): number[] {
  return cells.filter((cell) => state.values[cell] === 0);
}

function positionsOf(state: CandidateState, cells: readonly number[], digit: number): number[] {
  return cells.filter((cell) => hasCandidate(state, cell, digit));
}

function combinations<T>(items: readonly T[], size: number): T[][] {
  const result: T[][] = [];
  const pick = (start: number, chosen: T[]): void => {
    if (chosen.length === size) {
      result.push(chosen.slice());
      return;
    }
    for (let i = start; i <= items.length - (size - chosen.length); i++) {
      chosen.push(items[i] as T);
      pick(i + 1, chosen);
      chosen.pop();
    }
  };
  pick(0, []);
  return result;
}

function eliminationStep(technique: Technique, eliminations: Elimination[]): SolveStep | null {
  if (eliminations.length === 0) return null;
  const seen = new Set<string>();
  const unique = eliminations.filter(({ cell, value }) => {
    const key = `${cell}:${value}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { technique, eliminations: unique };
}

/** Naked single: an empty cell with exactly one candidate left. */
export const findNakedSingle: TechniqueFinder = (state) => {
  for (let cell = 0; cell < state.values.length; cell++) {
    const mask = state.candidates[cell] ?? 0;
    if (state.values[cell] === 0 && bitCount(mask) === 1) {
      return {
        technique: "naked-single",
        placement: { cell, value: digitsOf(mask)[0] as number },
        eliminations: [],
      };
    }
  }
  return null;
};

/** Hidden single: a digit that fits in only one cell of a row, column or box. */
export const findHiddenSingle: TechniqueFinder = (state) => {
  for (const unit of UNITS) {
    for (let digit = 1; digit <= BOARD_SIZE; digit++) {
      const positions = positionsOf(state, unit, digit);
      if (positions.length === 1) {
        return {
          technique: "hidden-single",
          placement: { cell: positions[0] as number, value: digit },
          eliminations: [],
        };
      }
    }
  }
  return null;
};

function findNakedSubset(state: CandidateState, size: number, technique: Technique) {
  for (const unit of UNITS) {
    const empties = emptyCells(state, unit);
    const small = empties.filter((cell) => {
      const count = bitCount(state.candidates[cell] ?? 0);
      return count >= 2 && count <= size;
    });
    for (const subset of combinations(small, size)) {
      const union = subset.reduce((mask, cell) => mask | (state.candidates[cell] ?? 0), 0);
      if (bitCount(union) !== size) continue;
      const eliminations: Elimination[] = [];
      for (const cell of empties) {
        if (subset.includes(cell)) continue;
        for (const digit of digitsOf((state.candidates[cell] ?? 0) & union)) {
          eliminations.push({ cell, value: digit });
        }
      }
      const step = eliminationStep(technique, eliminations);
      if (step) return step;
    }
  }
  return null;
}

function findHiddenSubset(state: CandidateState, size: number, technique: Technique) {
  for (const unit of UNITS) {
    const digits: number[] = [];
    for (let digit = 1; digit <= BOARD_SIZE; digit++) {
      const count = positionsOf(state, unit, digit).length;
      if (count >= 2 && count <= size) digits.push(digit);
    }
    for (const subset of combinations(digits, size)) {
      const cells = new Set<number>();
      for (const digit of subset) {
        for (const cell of positionsOf(state, unit, digit)) cells.add(cell);
      }
      if (cells.size !== size) continue;
      const keep = subset.reduce((mask, digit) => mask | digitBit(digit), 0);
      const eliminations: Elimination[] = [];
      for (const cell of cells) {
        for (const digit of digitsOf((state.candidates[cell] ?? 0) & ~keep)) {
          eliminations.push({ cell, value: digit });
        }
      }
      const step = eliminationStep(technique, eliminations);
      if (step) return step;
    }
  }
  return null;
}

/** Naked pair: two cells of a unit share the same two candidates; nobody else in the unit has them. */
export const findNakedPair: TechniqueFinder = (state) => findNakedSubset(state, 2, "naked-pair");

/** Naked triple: three cells of a unit hold only three candidates between them. */
export const findNakedTriple: TechniqueFinder = (state) =>
  findNakedSubset(state, 3, "naked-triple");

/** Hidden pair: two digits fit in only the same two cells of a unit; other candidates go. */
export const findHiddenPair: TechniqueFinder = (state) => findHiddenSubset(state, 2, "hidden-pair");

/** Hidden triple: three digits fit in only the same three cells of a unit. */
export const findHiddenTriple: TechniqueFinder = (state) =>
  findHiddenSubset(state, 3, "hidden-triple");

/**
 * Pointing: a digit's candidates within a box all lie in one row (or column), so the digit is removed
 * from the rest of that row (or column).
 */
export const findPointing: TechniqueFinder = (state) => {
  for (const box of BOXES) {
    for (let digit = 1; digit <= BOARD_SIZE; digit++) {
      const positions = positionsOf(state, box, digit);
      if (positions.length < 2) continue;
      const lines = [
        { line: ROWS, index: rowOf, positions },
        { line: COLS, index: colOf, positions },
      ];
      for (const { line, index } of lines) {
        const first = index(positions[0] as number);
        if (!positions.every((cell) => index(cell) === first)) continue;
        const eliminations = positionsOf(state, line[first] as number[], digit)
          .filter((cell) => !box.includes(cell))
          .map((cell) => ({ cell, value: digit }));
        const step = eliminationStep("pointing", eliminations);
        if (step) return step;
      }
    }
  }
  return null;
};

/**
 * Box-line reduction (claiming): a digit's candidates within a row (or column) all lie in one box, so
 * the digit is removed from the rest of that box.
 */
export const findBoxLine: TechniqueFinder = (state) => {
  for (const line of [...ROWS, ...COLS]) {
    for (let digit = 1; digit <= BOARD_SIZE; digit++) {
      const positions = positionsOf(state, line, digit);
      if (positions.length < 2) continue;
      const box = boxOf(positions[0] as number);
      if (!positions.every((cell) => boxOf(cell) === box)) continue;
      const eliminations = positionsOf(state, BOXES[box] as number[], digit)
        .filter((cell) => !line.includes(cell))
        .map((cell) => ({ cell, value: digit }));
      const step = eliminationStep("box-line", eliminations);
      if (step) return step;
    }
  }
  return null;
};

function findFish(state: CandidateState, size: number, technique: Technique) {
  const orientations = [
    { base: ROWS, cover: COLS, coverIndex: colOf },
    { base: COLS, cover: ROWS, coverIndex: rowOf },
  ];
  for (let digit = 1; digit <= BOARD_SIZE; digit++) {
    for (const { base, cover, coverIndex } of orientations) {
      const candidatesLines = base
        .map((line, index) => ({ index, positions: positionsOf(state, line, digit) }))
        .filter(({ positions }) => positions.length >= 2 && positions.length <= size);
      for (const lines of combinations(candidatesLines, size)) {
        const coverSet = new Set<number>();
        for (const { positions } of lines) {
          for (const cell of positions) coverSet.add(coverIndex(cell));
        }
        if (coverSet.size !== size) continue;
        const baseCells = new Set(lines.flatMap(({ positions }) => positions));
        const eliminations: Elimination[] = [];
        for (const coverLine of coverSet) {
          for (const cell of positionsOf(state, cover[coverLine] as number[], digit)) {
            if (!baseCells.has(cell)) eliminations.push({ cell, value: digit });
          }
        }
        const step = eliminationStep(technique, eliminations);
        if (step) return step;
      }
    }
  }
  return null;
}

/**
 * X-Wing: a digit fits in exactly two cells in each of two rows, in the same two columns (or the
 * transpose), so it is removed from the rest of those columns (or rows).
 */
export const findXWing: TechniqueFinder = (state) => findFish(state, 2, "x-wing");

/** Swordfish: the three-line version of X-Wing. */
export const findSwordfish: TechniqueFinder = (state) => findFish(state, 3, "swordfish");

/**
 * XY-Wing: a pivot cell with candidates {x, y} sees two pincers with {x, z} and {y, z}. Whichever
 * value the pivot takes, one pincer becomes z, so z is removed from every cell seeing both pincers.
 */
export const findXyWing: TechniqueFinder = (state) => {
  const bivalue = (cell: number) =>
    state.values[cell] === 0 && bitCount(state.candidates[cell] ?? 0) === 2;
  for (let pivot = 0; pivot < state.values.length; pivot++) {
    if (!bivalue(pivot)) continue;
    const pivotMask = state.candidates[pivot] ?? 0;
    const [x, y] = digitsOf(pivotMask) as [number, number];
    const wings = (PEERS[pivot] as number[]).filter(bivalue);
    for (const a of wings) {
      const maskA = state.candidates[a] ?? 0;
      if (maskA === pivotMask || !(maskA & digitBit(x)) || maskA & digitBit(y)) continue;
      const zMask = maskA & ~digitBit(x);
      for (const b of wings) {
        if (b === a) continue;
        if ((state.candidates[b] ?? 0) !== (digitBit(y) | zMask)) continue;
        const z = digitsOf(zMask)[0] as number;
        const eliminations = (PEERS[a] as number[])
          .filter((cell) => cell !== b && cell !== pivot && isPeer(cell, b))
          .filter((cell) => hasCandidate(state, cell, z))
          .map((cell) => ({ cell, value: z }));
        const step = eliminationStep("xy-wing", eliminations);
        if (step) return step;
      }
    }
  }
  return null;
};

/** Every technique's finder, keyed by technique name. */
export const TECHNIQUE_FINDERS: Readonly<Record<Technique, TechniqueFinder>> = {
  "naked-single": findNakedSingle,
  "hidden-single": findHiddenSingle,
  "naked-pair": findNakedPair,
  "hidden-pair": findHiddenPair,
  pointing: findPointing,
  "box-line": findBoxLine,
  "naked-triple": findNakedTriple,
  "hidden-triple": findHiddenTriple,
  "x-wing": findXWing,
  "xy-wing": findXyWing,
  swordfish: findSwordfish,
};
