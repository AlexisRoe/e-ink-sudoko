/** A small example board of the guide, ready for `SudokuBoard`. */
export interface ExampleBoard {
  /** 81 cell values in row-major order; `0` is an empty cell. */
  values: number[];
  /** Cells holding a number, shown as givens. */
  givens: ReadonlySet<number>;
}
