import type { HTMLAttributes } from "react";
import { cx } from "@/shared/utils/cx.utils";
import "@/ui/candidates/sudoku-board/sudoku-board.component.css";

const SIZE = 9;
const BOX = 3;
const LINES = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const EMPTY_SET: ReadonlySet<number> = new Set();

/** Props accepted by {@link SudokuBoard}. */
export interface SudokuBoardProps extends Omit<HTMLAttributes<HTMLTableElement>, "role"> {
  /** Accessible name of the board, e.g. "Puzzle". */
  label: string;
  /** 81 cell values in row-major order; `0` is an empty cell. */
  values: readonly number[];
  /** Cells that belong to the original puzzle; shown bold. */
  givens: ReadonlySet<number>;
  /** Per cell, a bitmask of pencil marks (bit `d - 1` = digit `d`). Shown only in empty cells. */
  notes?: readonly number[];
  /** Cells revealed by a hint; shown with a double underline. */
  hinted?: ReadonlySet<number>;
  /** Cells to show as wrong; shown inverted (white on black). */
  errors?: ReadonlySet<number>;
  /**
   * Cells to emphasise by inversion (white on black) without calling them wrong, e.g. the starting
   * numbers of an automatically solved puzzle.
   */
  inverted?: ReadonlySet<number>;
  /**
   * The selected cell, framed with a double-thick border; `null` for none. Frames lie on the
   * cell's four grid lines, so they look the same at box edges, the board edge and inside a box.
   */
  selectedCell?: number | null;
  /** A digit (1–9) to emphasise in cells (bold, underline, thick frame) and notes; `null` for none. */
  highlightDigit?: number | null;
  /** Marks the board as taking pencil marks: its outer border turns dashed. */
  notesMode?: boolean;
  /** Called with the cell index when a cell is tapped. Without it, the board is read-only. */
  onCellPress?: (cell: number) => void;
}

function describeCell(
  cell: number,
  value: number,
  noteDigits: number[],
  flags: { given: boolean; hinted: boolean; error: boolean; selected: boolean },
): string {
  const parts = [`Row ${Math.floor(cell / SIZE) + 1}, column ${(cell % SIZE) + 1}`];
  parts.push(value ? String(value) : "empty");

  if (flags.given) parts.push("given");
  if (flags.hinted) parts.push("hint");
  if (flags.error) parts.push("wrong");
  if (flags.selected) parts.push("selected");
  if (!value && noteDigits.length > 0) parts.push(`notes ${noteDigits.join(" ")}`);

  return parts.join(", ");
}

/**
 * A 9×9 Sudoku board for e-ink: thick 3×3 box borders, and state shown only by weight, underline,
 * border thickness and inversion, never by colour or animation. Interactive when `onCellPress` is
 * given (each cell is a button with a descriptive label), otherwise a read-only illustration.
 *
 * @example
 * ```tsx
 * <SudokuBoard
 *   label="Puzzle"
 *   values={values}
 *   givens={givens}
 *   notes={notes}
 *   selectedCell={selected}
 *   highlightDigit={5}
 *   onCellPress={(cell) => select(cell)}
 * />
 * ```
 */
export function SudokuBoard({
  label,
  values,
  givens,
  notes,
  hinted = EMPTY_SET,
  errors = EMPTY_SET,
  inverted = EMPTY_SET,
  selectedCell = null,
  highlightDigit = null,
  notesMode = false,
  onCellPress,
  className,
  ...rest
}: SudokuBoardProps) {
  const interactive = onCellPress !== undefined;

  return (
    <table
      {...rest}
      aria-label={label}
      className={cx(
        "eink-sudoku-board",
        ["eink-sudoku-board--readonly", !interactive],
        ["eink-sudoku-board--notes", notesMode],
        [className ?? "", Boolean(className)],
      )}
    >
      <tbody className="eink-sudoku-board__body">
        {LINES.map((row) => (
          <tr className="eink-sudoku-board__row" key={row}>
            {LINES.map((col) => {
              const cell = row * SIZE + col;
              const value = values[cell] ?? 0;
              const mask = notes?.[cell] ?? 0;
              const noteDigits = value ? [] : DIGITS.filter((d) => mask & (1 << (d - 1)));
              const flags = {
                given: givens.has(cell),
                hinted: hinted.has(cell),
                error: errors.has(cell),
                selected: selectedCell === cell,
              };
              const highlighted = highlightDigit !== null && value === highlightDigit;
              const classes = cx(
                "eink-sudoku-board__cell",
                ["eink-sudoku-board__cell--given", flags.given],
                ["eink-sudoku-board__cell--hinted", flags.hinted],
                ["eink-sudoku-board__cell--error", flags.error],
                ["eink-sudoku-board__cell--inverted", inverted.has(cell)],
                ["eink-sudoku-board__cell--selected", flags.selected],
                ["eink-sudoku-board__cell--highlighted", highlighted],
                ["eink-sudoku-board__cell--box-right", col % BOX === BOX - 1 && col < SIZE - 1],
                ["eink-sudoku-board__cell--box-bottom", row % BOX === BOX - 1 && row < SIZE - 1],
              );
              const frame = flags.selected ? "selected" : highlighted ? "highlighted" : null;
              const frameElement = frame && (
                <span
                  aria-hidden="true"
                  className={cx(
                    `eink-sudoku-board__frame eink-sudoku-board__frame--${frame}`,
                    ["eink-sudoku-board__frame--box-top", row % BOX === 0],
                    ["eink-sudoku-board__frame--box-left", col % BOX === 0],
                    ["eink-sudoku-board__frame--box-right", col % BOX === BOX - 1],
                    ["eink-sudoku-board__frame--box-bottom", row % BOX === BOX - 1],
                  )}
                />
              );
              const content = value ? (
                <span className="eink-sudoku-board__value">{value}</span>
              ) : (
                <span className="eink-sudoku-board__notes" aria-hidden="true">
                  {DIGITS.map((digit) => (
                    <span
                      key={digit}
                      className={cx("eink-sudoku-board__note", [
                        "eink-sudoku-board__note--highlighted",
                        digit === highlightDigit,
                      ])}
                    >
                      {noteDigits.includes(digit) ? digit : ""}
                    </span>
                  ))}
                </span>
              );
              const name = describeCell(cell, value, noteDigits, flags);
              return (
                <td key={cell} className="eink-sudoku-board__gridcell">
                  {interactive ? (
                    <button
                      type="button"
                      className={classes}
                      aria-label={name}
                      onClick={() => onCellPress(cell)}
                    >
                      {content}
                      {frameElement}
                    </button>
                  ) : (
                    <span className={classes} role="img" aria-label={name}>
                      {content}
                      {frameElement}
                    </span>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
