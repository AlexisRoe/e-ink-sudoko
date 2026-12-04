import { describe, expect, it } from "vitest";
import {
  findBoxLine,
  findHiddenPair,
  findHiddenSingle,
  findHiddenTriple,
  findNakedPair,
  findNakedSingle,
  findNakedTriple,
  findPointing,
  findSwordfish,
  findXWing,
  findXyWing,
} from "@/sudoku/services/techniques.service";
import type { CandidateState, Elimination } from "@/sudoku/types/sudoku.types";
import { ALL_DIGITS_MASK, digitBit } from "@/sudoku/utils/grid.utils";

/** An empty board where every cell still allows every digit: no technique finds anything. */
function openState(): { values: number[]; candidates: number[] } {
  return {
    values: new Array<number>(81).fill(0),
    candidates: new Array<number>(81).fill(ALL_DIGITS_MASK),
  };
}

function mask(...digits: number[]): number {
  return digits.reduce((m, d) => m | digitBit(d), 0);
}

function removeDigit(state: { candidates: number[] }, cells: number[], digit: number): void {
  for (const cell of cells)
    state.candidates[cell] = (state.candidates[cell] ?? 0) & ~digitBit(digit);
}

function cellsOfRow(row: number): number[] {
  return Array.from({ length: 9 }, (_, c) => row * 9 + c);
}

function cellsOfCol(col: number): number[] {
  return Array.from({ length: 9 }, (_, r) => r * 9 + col);
}

function sortElims(eliminations: readonly Elimination[]): Elimination[] {
  return [...eliminations].sort((a, b) => a.cell - b.cell || a.value - b.value);
}

describe("techniques on an open board", () => {
  it.each([
    ["naked single", findNakedSingle],
    ["hidden single", findHiddenSingle],
    ["naked pair", findNakedPair],
    ["hidden pair", findHiddenPair],
    ["naked triple", findNakedTriple],
    ["hidden triple", findHiddenTriple],
    ["pointing", findPointing],
    ["box-line", findBoxLine],
    ["x-wing", findXWing],
    ["swordfish", findSwordfish],
    ["xy-wing", findXyWing],
  ])("finds no %s when every candidate is still open", (_, finder) => {
    expect(finder(openState())).toBeNull();
  });
});

describe("findNakedSingle", () => {
  it("places the only candidate left in a cell", () => {
    const state = openState();
    state.candidates[40] = mask(5);
    expect(findNakedSingle(state)).toEqual({
      technique: "naked-single",
      placement: { cell: 40, value: 5 },
      eliminations: [],
    });
  });

  it("ignores filled cells", () => {
    const state: CandidateState = {
      values: [7, ...new Array<number>(80).fill(0)],
      candidates: [0, ...new Array<number>(80).fill(ALL_DIGITS_MASK)],
    };
    expect(findNakedSingle(state)).toBeNull();
  });
});

describe("findHiddenSingle", () => {
  it("places a digit that fits in only one cell of a row", () => {
    const state = openState();
    removeDigit(
      state,
      cellsOfRow(0).filter((cell) => cell !== 4),
      5,
    );
    expect(findHiddenSingle(state)?.placement).toEqual({ cell: 4, value: 5 });
  });
});

describe("findNakedPair", () => {
  it("removes the pair's digits from the rest of the unit", () => {
    const state = openState();
    state.candidates[0] = mask(1, 2);
    state.candidates[5] = mask(1, 2);
    const step = findNakedPair(state);
    expect(step?.technique).toBe("naked-pair");
    const expected = [1, 2, 3, 4, 6, 7, 8].flatMap((cell) => [
      { cell, value: 1 },
      { cell, value: 2 },
    ]);
    expect(sortElims(step?.eliminations ?? [])).toEqual(sortElims(expected));
  });

  it("finds nothing when the pair's digits are already gone elsewhere", () => {
    const state = openState();
    state.candidates[0] = mask(1, 2);
    state.candidates[5] = mask(1, 2);
    removeDigit(state, [1, 2, 3, 4, 6, 7, 8], 1);
    removeDigit(state, [1, 2, 3, 4, 6, 7, 8], 2);
    expect(findNakedPair(state)).toBeNull();
  });
});

describe("findNakedTriple", () => {
  it("removes three digits held by three cells from the rest of the row", () => {
    const state = openState();
    state.candidates[0] = mask(1, 2);
    state.candidates[4] = mask(2, 3);
    state.candidates[8] = mask(1, 3);
    const step = findNakedTriple(state);
    expect(step?.technique).toBe("naked-triple");
    const expected = [1, 2, 3, 5, 6, 7].flatMap((cell) =>
      [1, 2, 3].map((value) => ({ cell, value })),
    );
    expect(sortElims(step?.eliminations ?? [])).toEqual(sortElims(expected));
  });
});

describe("findHiddenPair", () => {
  it("strips every other candidate from two cells that alone hold two digits", () => {
    const state = openState();
    const others = cellsOfRow(0).filter((cell) => cell !== 4 && cell !== 5);
    removeDigit(state, others, 8);
    removeDigit(state, others, 9);
    const step = findHiddenPair(state);
    expect(step?.technique).toBe("hidden-pair");
    const expected = [4, 5].flatMap((cell) =>
      [1, 2, 3, 4, 5, 6, 7].map((value) => ({ cell, value })),
    );
    expect(sortElims(step?.eliminations ?? [])).toEqual(sortElims(expected));
  });
});

describe("findHiddenTriple", () => {
  it("strips every other candidate from three cells that alone hold three digits", () => {
    const state = openState();
    const others = cellsOfRow(0).filter((cell) => ![1, 4, 7].includes(cell));
    for (const digit of [7, 8, 9]) removeDigit(state, others, digit);
    const step = findHiddenTriple(state);
    expect(step?.technique).toBe("hidden-triple");
    const expected = [1, 4, 7].flatMap((cell) =>
      [1, 2, 3, 4, 5, 6].map((value) => ({ cell, value })),
    );
    expect(sortElims(step?.eliminations ?? [])).toEqual(sortElims(expected));
  });
});

describe("findPointing", () => {
  it("removes a digit from the rest of a row when a box holds it only in that row", () => {
    const state = openState();
    removeDigit(state, [2, 9, 10, 11, 18, 19, 20], 6);
    const step = findPointing(state);
    expect(step?.technique).toBe("pointing");
    expect(sortElims(step?.eliminations ?? [])).toEqual(
      [3, 4, 5, 6, 7, 8].map((cell) => ({ cell, value: 6 })),
    );
  });
});

describe("findBoxLine", () => {
  it("removes a digit from the rest of a box when a row holds it only in that box", () => {
    const state = openState();
    removeDigit(state, [3, 4, 5, 6, 7, 8], 6);
    const step = findBoxLine(state);
    expect(step?.technique).toBe("box-line");
    expect(sortElims(step?.eliminations ?? [])).toEqual(
      [9, 10, 11, 18, 19, 20].map((cell) => ({ cell, value: 6 })),
    );
  });
});

describe("findXWing", () => {
  it("removes the digit from the rest of both columns", () => {
    const state = openState();
    for (const row of [1, 5]) {
      removeDigit(
        state,
        cellsOfRow(row).filter((cell) => cell % 9 !== 2 && cell % 9 !== 6),
        7,
      );
    }
    const step = findXWing(state);
    expect(step?.technique).toBe("x-wing");
    const expected = [...cellsOfCol(2), ...cellsOfCol(6)]
      .filter((cell) => ![1, 5].includes(Math.floor(cell / 9)))
      .map((cell) => ({ cell, value: 7 }));
    expect(sortElims(step?.eliminations ?? [])).toEqual(sortElims(expected));
  });
});

describe("findSwordfish", () => {
  it("removes the digit from the rest of three columns covered by three rows", () => {
    const state = openState();
    const pattern: Record<number, number[]> = { 0: [1, 4], 3: [4, 7], 6: [1, 7] };
    for (const [row, cols] of Object.entries(pattern)) {
      removeDigit(
        state,
        cellsOfRow(Number(row)).filter((cell) => !cols.includes(cell % 9)),
        4,
      );
    }
    expect(findXWing(state)).toBeNull();
    const step = findSwordfish(state);
    expect(step?.technique).toBe("swordfish");
    const expected = [1, 4, 7]
      .flatMap(cellsOfCol)
      .filter((cell) => ![0, 3, 6].includes(Math.floor(cell / 9)))
      .map((cell) => ({ cell, value: 4 }));
    expect(sortElims(step?.eliminations ?? [])).toEqual(sortElims(expected));
  });
});

describe("findXyWing", () => {
  it("removes z from every cell that sees both pincers", () => {
    const state = openState();
    state.candidates[0] = mask(1, 2);
    state.candidates[1] = mask(1, 3);
    state.candidates[9] = mask(2, 3);
    const step = findXyWing(state);
    expect(step?.technique).toBe("xy-wing");
    expect(sortElims(step?.eliminations ?? [])).toEqual(
      [2, 10, 11, 18, 19, 20].map((cell) => ({ cell, value: 3 })),
    );
  });

  it("finds nothing when the pincers do not share a digit", () => {
    const state = openState();
    state.candidates[0] = mask(1, 2);
    state.candidates[1] = mask(1, 3);
    state.candidates[9] = mask(2, 4);
    expect(findXyWing(state)).toBeNull();
  });
});
