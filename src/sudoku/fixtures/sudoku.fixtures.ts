/**
 * Known boards for engine tests. `CLASSIC_PUZZLE` is the well-known example from the Wikipedia
 * "Sudoku" article; it is solvable with singles only.
 */
export const CLASSIC_PUZZLE =
  "530070000600195000098000060800060003400803001700020006060000280000419005000080079";

/** The unique solution of `CLASSIC_PUZZLE`. */
export const CLASSIC_SOLUTION =
  "534678912672195348198342567859761423426853791713924856961537284287419635345286179";

/**
 * `CLASSIC_SOLUTION` with an unavoidable rectangle removed (rows 4–5, columns 6 and 9 swap 1 and 3),
 * so it has exactly two solutions, `CLASSIC_SOLUTION` being one of them. Shaped like a puzzle a
 * tampered store or file could contain: well-formed, consistent, with a valid solution, but unfair.
 */
export const TWO_SOLUTION_PUZZLE = [...CLASSIC_SOLUTION]
  .map((digit, cell) => ([32, 35, 41, 44].includes(cell) ? "0" : digit))
  .join("");
