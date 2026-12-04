import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SudokuBoard } from "@/ui/candidates/sudoku-board/sudoku-board.component";

const values = Array.from({ length: 81 }, (_, i) => (i === 0 ? 5 : i === 1 ? 3 : i === 10 ? 5 : 0));
const givens = new Set([0]);

describe("SudokuBoard", () => {
  it("renders 81 labelled cells in 9 rows", () => {
    render(<SudokuBoard label="Puzzle" values={values} givens={givens} onCellPress={() => {}} />);
    const board = screen.getByRole("grid", { name: "Puzzle" });
    expect(within(board).getAllByRole("row")).toHaveLength(9);
    expect(within(board).getAllByRole("button")).toHaveLength(81);
    expect(screen.getByRole("button", { name: "Row 1, column 1, 5, given" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Row 1, column 3, empty" })).toBeInTheDocument();
  });

  it("reports the tapped cell", async () => {
    const onCellPress = vi.fn();
    render(
      <SudokuBoard label="Puzzle" values={values} givens={givens} onCellPress={onCellPress} />,
    );
    await userEvent.click(screen.getByRole("button", { name: /^Row 2, column 2,/ }));
    expect(onCellPress).toHaveBeenCalledWith(10);
  });

  it("shows givens bold, hints underlined and wrong cells inverted", () => {
    render(
      <SudokuBoard
        label="Puzzle"
        values={values}
        givens={givens}
        hinted={new Set([1])}
        errors={new Set([10])}
        onCellPress={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: /Row 1, column 1, 5, given/ })).toHaveClass(
      "eink-sudoku-board__cell--given",
    );
    expect(screen.getByRole("button", { name: /Row 1, column 2, 3, hint/ })).toHaveClass(
      "eink-sudoku-board__cell--hinted",
    );
    expect(screen.getByRole("button", { name: /Row 2, column 2, 5, wrong/ })).toHaveClass(
      "eink-sudoku-board__cell--error",
    );
  });

  it("inverts the cells given as inverted without calling them wrong", () => {
    render(
      <SudokuBoard
        label="Puzzle"
        values={values}
        givens={givens}
        inverted={givens}
        onCellPress={() => {}}
      />,
    );
    const given = screen.getByRole("button", { name: /Row 1, column 1, 5, given/ });
    expect(given).toHaveClass("eink-sudoku-board__cell--inverted");
    expect(given).not.toHaveAccessibleName(/wrong/);
    expect(screen.getByRole("button", { name: /Row 1, column 3, empty/ })).not.toHaveClass(
      "eink-sudoku-board__cell--inverted",
    );
  });

  it("strikes through repeated numbers and names them repeated, without calling them wrong", () => {
    render(
      <SudokuBoard
        label="Puzzle"
        values={values}
        givens={givens}
        conflicts={new Set([0, 10])}
        onCellPress={() => {}}
      />,
    );
    const given = screen.getByRole("button", { name: "Row 1, column 1, 5, given, repeated" });
    expect(given).toHaveClass("eink-sudoku-board__cell--conflict");
    expect(given).not.toHaveAccessibleName(/wrong/);
    expect(screen.getByRole("button", { name: /^Row 1, column 2, 3$/ })).not.toHaveClass(
      "eink-sudoku-board__cell--conflict",
    );
  });

  it("emphasises every cell with the highlighted digit", () => {
    render(
      <SudokuBoard
        label="Puzzle"
        values={values}
        givens={givens}
        highlightDigit={5}
        onCellPress={() => {}}
      />,
    );
    const highlighted = screen
      .getAllByRole("button")
      .filter((cell) => cell.classList.contains("eink-sudoku-board__cell--highlighted"));
    expect(highlighted.map((cell) => cell.getAttribute("aria-label"))).toEqual([
      "Row 1, column 1, 5, given",
      "Row 2, column 2, 5",
    ]);
  });

  it("shows notes in empty cells and emphasises the highlighted note", () => {
    const notes = new Array(81).fill(0);
    notes[2] = (1 << 0) | (1 << 4); // 1 and 5
    render(
      <SudokuBoard
        label="Puzzle"
        values={values}
        givens={givens}
        notes={notes}
        highlightDigit={5}
        onCellPress={() => {}}
      />,
    );
    const cell = screen.getByRole("button", { name: "Row 1, column 3, empty, notes 1 5" });
    const highlightedNotes = cell.querySelectorAll(".eink-sudoku-board__note--highlighted");
    expect(highlightedNotes).toHaveLength(1);
    expect(highlightedNotes[0]).toHaveTextContent("5");
  });

  it("marks the selected cell", () => {
    render(
      <SudokuBoard
        label="Puzzle"
        values={values}
        givens={givens}
        selectedCell={2}
        onCellPress={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: /Row 1, column 3, empty, selected/ })).toHaveClass(
      "eink-sudoku-board__cell--selected",
    );
  });

  it("is read-only without a press handler", () => {
    render(<SudokuBoard label="Example" values={values} givens={givens} />);
    expect(screen.getByRole("table", { name: "Example" })).toBeInTheDocument();
    expect(screen.queryAllByRole("button")).toHaveLength(0);
  });
});

describe("SudokuBoard cell frames", () => {
  const frameOf = (name: RegExp) =>
    screen.getByRole("button", { name }).querySelector(".eink-sudoku-board__frame");

  it("frames the selected cell with the thick frame and highlighted cells with the thinner one", () => {
    render(
      <SudokuBoard
        label="Puzzle"
        values={values}
        givens={givens}
        selectedCell={0}
        highlightDigit={5}
        onCellPress={() => {}}
      />,
    );
    expect(frameOf(/^Row 1, column 1,/)).toHaveClass("eink-sudoku-board__frame--selected");
    expect(frameOf(/^Row 2, column 2,/)).toHaveClass("eink-sudoku-board__frame--highlighted");
    expect(frameOf(/^Row 1, column 3,/)).toBeNull();
    expect(document.querySelectorAll(".eink-sudoku-board__frame")).toHaveLength(2);
    expect(frameOf(/^Row 1, column 1,/)).toHaveAttribute("aria-hidden", "true");
  });

  it.each([
    ["the top-left corner", 0, ["top", "left"]],
    ["a cell inside a box", 10, []],
    ["the right edge of the first box", 2, ["top", "right"]],
    ["the bottom-right corner of the middle box", 50, ["right", "bottom"]],
    ["the bottom-right corner of the board", 80, ["right", "bottom"]],
    ["the left edge of the middle box", 39, ["left"]],
  ] as const)("covers the thick box lines at %s", (_name, cell, thickSides) => {
    render(
      <SudokuBoard
        label="Puzzle"
        values={values}
        givens={givens}
        selectedCell={cell}
        onCellPress={() => {}}
      />,
    );
    const frame = document.querySelector(".eink-sudoku-board__frame") as HTMLElement;
    for (const side of ["top", "left", "right", "bottom"]) {
      const expected = (thickSides as readonly string[]).includes(side);
      expect(frame.classList.contains(`eink-sudoku-board__frame--box-${side}`)).toBe(expected);
    }
  });

  it("also frames cells of a read-only board", () => {
    render(<SudokuBoard label="Puzzle" values={values} givens={givens} selectedCell={40} />);
    expect(document.querySelectorAll(".eink-sudoku-board__frame")).toHaveLength(1);
  });
});

describe("SudokuBoard notes mode", () => {
  it("gets a dashed border only in notes mode", () => {
    const { rerender } = render(<SudokuBoard label="Puzzle" values={values} givens={givens} />);
    expect(screen.getByRole("table", { name: "Puzzle" })).not.toHaveClass(
      "eink-sudoku-board--notes",
    );
    rerender(<SudokuBoard label="Puzzle" values={values} givens={givens} notesMode />);
    expect(screen.getByRole("table", { name: "Puzzle" })).toHaveClass("eink-sudoku-board--notes");
  });
});

describe("SudokuBoard keyboard", () => {
  /** Renders an interactive board with spies for every keyboard callback. */
  function renderKeyboardBoard(selectedCell: number | null = null) {
    const handlers = {
      onCellPress: vi.fn(),
      onCellSelect: vi.fn(),
      onDigitKey: vi.fn(),
      onEraseKey: vi.fn(),
    };
    const view = render(
      <SudokuBoard
        label="Puzzle"
        values={values}
        givens={givens}
        selectedCell={selectedCell}
        {...handlers}
      />,
    );
    return { ...handlers, rerender: view.rerender };
  }

  /** The cell button at a row and column, both from 1. */
  const cellAt = (row: number, col: number) =>
    screen.getByRole("button", { name: new RegExp(`^Row ${row}, column ${col},`) });

  it("is a grid with one tab stop: the selected cell, else the first", () => {
    renderKeyboardBoard(40);
    expect(screen.getByRole("grid", { name: "Puzzle" })).toBeInTheDocument();
    const stops = screen.getAllByRole("button").filter((b) => b.tabIndex === 0);
    expect(stops).toEqual([cellAt(5, 5)]);
  });

  it("makes the first cell the tab stop when nothing is selected", () => {
    renderKeyboardBoard();
    const stops = screen.getAllByRole("button").filter((b) => b.tabIndex === 0);
    expect(stops).toEqual([cellAt(1, 1)]);
  });

  it("marks the selected cell's grid cell as selected for assistive technology", () => {
    renderKeyboardBoard(2);
    const selected = screen.getAllByRole("gridcell").filter((c) => c.ariaSelected === "true");
    expect(selected).toHaveLength(1);
    expect(within(selected[0] as HTMLElement).getByRole("button")).toBe(cellAt(1, 3));
  });

  it.each([
    ["{ArrowRight}", 40, 41],
    ["{ArrowLeft}", 40, 39],
    ["{ArrowDown}", 40, 49],
    ["{ArrowUp}", 40, 31],
    ["{Home}", 40, 36],
    ["{End}", 40, 44],
  ])("moves focus and selection with %s", async (key, from, to) => {
    const { onCellSelect, onCellPress } = renderKeyboardBoard(from);
    screen
      .getAllByRole("button")
      .find((b) => b.tabIndex === 0)
      ?.focus();
    await userEvent.keyboard(key);
    expect(onCellSelect).toHaveBeenCalledWith(to);
    expect(document.activeElement).toBe(screen.getAllByRole("button")[to]);
    expect(onCellPress).not.toHaveBeenCalled();
  });

  it.each([
    ["{ArrowLeft}", 0],
    ["{ArrowUp}", 0],
    ["{ArrowRight}", 8],
    ["{ArrowDown}", 80],
  ])("stays at the board edge with %s", async (key, edge) => {
    const { onCellSelect } = renderKeyboardBoard(edge);
    screen.getAllByRole("button")[edge]?.focus();
    await userEvent.keyboard(key);
    expect(onCellSelect).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(screen.getAllByRole("button")[edge]);
  });

  it.each([1, 5, 9])("reports the typed digit %i for the focused cell", async (digit) => {
    const { onDigitKey, onCellSelect } = renderKeyboardBoard();
    await userEvent.click(cellAt(2, 3));
    await userEvent.keyboard(String(digit));
    expect(onCellSelect).toHaveBeenCalledWith(11);
    expect(onDigitKey).toHaveBeenCalledWith(digit);
  });

  it.each(["{Backspace}", "{Delete}"])("reports %s as erase", async (key) => {
    const { onEraseKey } = renderKeyboardBoard(0);
    cellAt(1, 1).focus();
    await userEvent.keyboard(key);
    expect(onEraseKey).toHaveBeenCalledTimes(1);
  });

  it.each(["0", "a", "{Escape}", "{Tab}", "+"])("ignores the key %s", async (key) => {
    const { onDigitKey, onEraseKey, onCellSelect } = renderKeyboardBoard(0);
    cellAt(1, 1).focus();
    await userEvent.keyboard(key);
    expect(onDigitKey).not.toHaveBeenCalled();
    expect(onEraseKey).not.toHaveBeenCalled();
    expect(onCellSelect).not.toHaveBeenCalled();
  });

  it("ignores digits typed with a modifier, which belong to the browser", async () => {
    const { onDigitKey } = renderKeyboardBoard(0);
    cellAt(1, 1).focus();
    await userEvent.keyboard("{Control>}5{/Control}{Alt>}5{/Alt}{Meta>}5{/Meta}");
    expect(onDigitKey).not.toHaveBeenCalled();
  });

  it("presses the focused cell with Enter like a tap", async () => {
    const { onCellPress } = renderKeyboardBoard(12);
    screen.getAllByRole("button")[12]?.focus();
    await userEvent.keyboard("{Enter}");
    expect(onCellPress).toHaveBeenCalledWith(12);
  });

  it("stays a plain table without keyboard handling when read-only", () => {
    render(<SudokuBoard label="Example" values={values} givens={givens} />);
    expect(screen.getByRole("table", { name: "Example" })).toBeInTheDocument();
    expect(screen.queryByRole("grid")).not.toBeInTheDocument();
  });
});
