/**
 * Example boards for the How to play screen, as 81-character strings (`0` = empty). The rules board
 * is a classic puzzle; the hidden single board shows a 5 that fits only in one cell of the top-left box.
 */
export const RULES_EXAMPLE =
  "530070000600195000098000060800060003400803001700020006060000280000419005000080079";

/** Board for the hidden single tip: in the top-left box, 5 can only go in the highlighted cell. */
export const HIDDEN_SINGLE_EXAMPLE =
  "000000000000500000000000005050000000000000000000000000000000000500000000000000000";

/** Cell highlighted in the hidden single example (row 1, column 3). */
export const HIDDEN_SINGLE_CELL = 2;

/** Techniques explained in "Tips and techniques", easiest first. */
export const TIPS: readonly { title: string; text: string }[] = [
  {
    title: "Scanning",
    text: "Look along rows and columns for where a number must go in a box.",
  },
  { title: "Naked single", text: "A cell where only one number is possible." },
  {
    title: "Hidden single",
    text: "A number that fits in only one cell of a row, column or box.",
  },
  {
    title: "Use notes",
    text: "Pencil in candidates once scanning stops giving results.",
  },
  {
    title: "Naked pair",
    text: "Two cells in a unit with the same two candidates. Remove those candidates from the rest of the unit.",
  },
  {
    title: "Pointing",
    text: "If a number's candidates in a box all lie in one row or column, remove it from the rest of that row or column.",
  },
  {
    title: "X-Wing (Expert)",
    text: "A number that fits in exactly two cells in each of two rows, in the same two columns. Remove it from the rest of those columns.",
  },
  { title: "Never guess", text: "Every puzzle here can be solved by logic alone." },
];
