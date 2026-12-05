import { type HTMLAttributes, type KeyboardEvent, useRef } from "react";
import { cx } from "@/shared/utils/cx.utils";
import "@/ui/candidates/sudoku-board/sudoku-board.component.css";

const SIZE = 9;
const BOX = 3;
const LINES = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const EMPTY_SET: ReadonlySet<number> = new Set();

/** How each navigation key moves within the board: rows and columns to step, or to the row's end. */
const MOVES: Readonly<Record<string, (row: number, col: number) => readonly [number, number]>> = {
  ArrowUp: (row, col) => [row - 1, col],
  ArrowDown: (row, col) => [row + 1, col],
  ArrowLeft: (row, col) => [row, col - 1],
  ArrowRight: (row, col) => [row, col + 1],
  Home: (row) => [row, 0],
  End: (row) => [row, SIZE - 1],
};

/** The digit a key types (`"1"`–`"9"` without Ctrl, Alt or Meta), or `null`. */
function typedDigit(event: KeyboardEvent): number | null {
  if (event.ctrlKey || event.altKey || event.metaKey) return null;
  return /^[1-9]$/.test(event.key) ? Number(event.key) : null;
}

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
   * Cells whose number repeats in their row, column or box; the number is struck through and the
   * cell is announced as "repeated". Independent of `errors`: a repetition is visible on the board,
   * a wrong number is not.
   */
  conflicts?: ReadonlySet<number>;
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
  /**
   * Called with the cell index when a cell is tapped (or pressed with Enter or Space). Without it,
   * the board is a read-only table; with it, the board is a keyboard-navigable grid.
   */
  onCellPress?: (cell: number) => void;
  /**
   * Called with the cell index when a cell other than `selectedCell` gets keyboard focus: by the
   * arrow keys, Home and End (within the row), Tab, or a tap. Selecting never changes a value.
   */
  onCellSelect?: (cell: number) => void;
  /** Called with 1–9 when a digit key is typed on a focused cell (not with Ctrl, Alt or Meta). */
  onDigitKey?: (digit: number) => void;
  /** Called when Backspace or Delete is pressed on a focused cell. */
  onEraseKey?: () => void;
}

/** What a cell is, for its accessible name. */
interface CellFlags {
  /** Part of the original puzzle. */
  given: boolean;
  /** Revealed by a hint. */
  hinted: boolean;
  /** Shown as wrong. */
  error: boolean;
  /** Its number repeats in its row, column or box. */
  conflict: boolean;
  /** The selected cell. */
  selected: boolean;
}

function describeCell(cell: number, value: number, noteDigits: number[], flags: CellFlags): string {
  const parts = [`Row ${Math.floor(cell / SIZE) + 1}, column ${(cell % SIZE) + 1}`];
  parts.push(value ? String(value) : "empty");

  if (flags.given) parts.push("given");
  if (flags.hinted) parts.push("hint");
  if (flags.error) parts.push("wrong");
  if (flags.conflict) parts.push("repeated");
  if (flags.selected) parts.push("selected");
  if (!value && noteDigits.length > 0) parts.push(`notes ${noteDigits.join(" ")}`);

  return parts.join(", ");
}

/**
 * A 9×9 Sudoku board for e-ink: thick 3×3 box borders, and state shown only by weight, underline,
 * border thickness and inversion, never by colour or animation. Interactive when `onCellPress` is
 * given: a grid whose cells are buttons with descriptive labels and a single tab stop (the selected
 * cell, else the first); arrow keys, Home and End move focus, and focus selects. Otherwise a
 * read-only illustration.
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
  conflicts = EMPTY_SET,
  inverted = EMPTY_SET,
  selectedCell = null,
  highlightDigit = null,
  notesMode = false,
  onCellPress,
  onCellSelect,
  onDigitKey,
  onEraseKey,
  className,
  ...rest
}: SudokuBoardProps) {
  const interactive = onCellPress !== undefined;
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const tabStop = selectedCell ?? 0;

  const handleKey = (cell: number, event: KeyboardEvent<HTMLButtonElement>) => {
    const move = MOVES[event.key];
    if (move) {
      event.preventDefault();
      const [row, col] = move(Math.floor(cell / SIZE), cell % SIZE);
      if (row >= 0 && row < SIZE && col >= 0 && col < SIZE)
        buttons.current[row * SIZE + col]?.focus();
      return;
    }
    const digit = typedDigit(event);
    if (digit !== null) {
      event.preventDefault();
      onDigitKey?.(digit);
    } else if (event.key === "Backspace" || event.key === "Delete") {
      event.preventDefault();
      onEraseKey?.();
    }
  };

  return (
    <table
      {...rest}
      role={interactive ? "grid" : undefined}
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
                conflict: value !== 0 && conflicts.has(cell),
                selected: selectedCell === cell,
              };
              const highlighted = highlightDigit !== null && value === highlightDigit;
              const classes = cx(
                "eink-sudoku-board__cell",
                ["eink-sudoku-board__cell--given", flags.given],
                ["eink-sudoku-board__cell--hinted", flags.hinted],
                ["eink-sudoku-board__cell--error", flags.error],
                ["eink-sudoku-board__cell--conflict", flags.conflict],
                ["eink-sudoku-board__cell--inverted", inverted.has(cell)],
                ["eink-sudoku-board__cell--selected", flags.selected],
                ["eink-sudoku-board__cell--highlighted", highlighted],
                ["eink-sudoku-board__cell--box-right", col % BOX === BOX - 1 && col < SIZE - 1],
                ["eink-sudoku-board__cell--box-bottom", row % BOX === BOX - 1 && row < SIZE - 1],
              );
              const frameElement = (flags.selected || highlighted) && (
                <span
                  aria-hidden="true"
                  className={cx(
                    "eink-sudoku-board__frame",
                    ["eink-sudoku-board__frame--selected", flags.selected],
                    ["eink-sudoku-board__frame--highlighted", !flags.selected && highlighted],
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
                <td
                  key={cell}
                  className="eink-sudoku-board__gridcell"
                  {...(interactive && { role: "gridcell", "aria-selected": flags.selected })}
                >
                  {interactive ? (
                    <button
                      type="button"
                      ref={(element) => {
                        buttons.current[cell] = element;
                      }}
                      tabIndex={cell === tabStop ? 0 : -1}
                      className={classes}
                      aria-label={name}
                      onClick={() => onCellPress(cell)}
                      onFocus={() => {
                        if (cell !== selectedCell) onCellSelect?.(cell);
                      }}
                      onKeyDown={(event) => handleKey(cell, event)}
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
