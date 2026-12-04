import { describe, expect, it } from "vitest";
import { RULES_EXAMPLE } from "@/how-to-play/constants/how-to-play.constants";
import { exampleBoard } from "@/how-to-play/utils/how-to-play.utils";

describe("exampleBoard", () => {
  it("reads the digits as values and the filled cells as givens", () => {
    const board = exampleBoard(`530070000${"0".repeat(72)}`);
    expect(board.values.slice(0, 9)).toEqual([5, 3, 0, 0, 7, 0, 0, 0, 0]);
    expect([...board.givens]).toEqual([0, 1, 4]);
  });

  it("returns an empty board without givens for an all-zero string", () => {
    const board = exampleBoard("0".repeat(81));
    expect(board.values).toHaveLength(81);
    expect(board.givens.size).toBe(0);
  });

  it("reads the guide's rules example as a full 81-cell board", () => {
    expect(exampleBoard(RULES_EXAMPLE).values).toHaveLength(81);
  });
});
