import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SudokuBoard } from "@/ui/candidates/sudoku-board/sudoku-board.component";

const values = Array.from({ length: 81 }, (_, i) => (i === 0 ? 5 : i === 1 ? 3 : i === 10 ? 5 : 0));
const givens = new Set([0]);

describe("SudokuBoard", () => {
  it("renders 81 labelled cells in 9 rows", () => {
    render(<SudokuBoard label="Puzzle" values={values} givens={givens} onCellPress={() => {}} />);
    const board = screen.getByRole("table", { name: "Puzzle" });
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
