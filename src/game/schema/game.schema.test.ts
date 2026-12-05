import { describe, expect, it } from "vitest";
import { makeCompletedGame, makeGame, TEST_NOW } from "@/game/fixtures/game.fixtures";
import { migrateGameRecord, parseGameRecord } from "@/game/schema/game.schema";
import { placeNumber, takeHint } from "@/game/services/game.service";
import type { GameRecord } from "@/game/types/game.types";
import { DEFAULT_SETTINGS } from "@/settings/constants/settings.constants";
import {
  CLASSIC_PUZZLE,
  CLASSIC_SOLUTION,
  TWO_SOLUTION_PUZZLE,
} from "@/sudoku/fixtures/sudoku.fixtures";

function played(): GameRecord {
  let game = makeGame();
  game = placeNumber(game, 2, 4, { autoRemoveNotes: true }, TEST_NOW);
  return takeHint(game, DEFAULT_SETTINGS, TEST_NOW).game;
}

function withField(field: string, value: unknown): unknown {
  return { ...played(), [field]: value };
}

describe("parseGameRecord", () => {
  it("accepts a valid played game and returns an equal clean copy", () => {
    const game = played();
    const parsed = parseGameRecord(structuredClone(game));
    expect(parsed).toEqual(game);
  });

  it("accepts a completed and an abandoned game", () => {
    expect(parseGameRecord(makeCompletedGame())).not.toBeNull();
    expect(
      parseGameRecord(makeGame({ status: "abandoned", finishedAt: TEST_NOW + 5 })),
    ).not.toBeNull();
  });

  it("accepts a daily game with a real date", () => {
    expect(parseGameRecord(makeGame({ isDaily: true, dailyDate: "2026-12-04" }))).not.toBeNull();
  });

  it.each([
    ["null", null],
    ["a string", "game"],
    ["an array", []],
    ["a number", 42],
  ])("rejects %s", (_, value) => {
    expect(parseGameRecord(value)).toBeNull();
  });

  it("rejects an unknown key", () => {
    expect(parseGameRecord({ ...played(), extra: true })).toBeNull();
  });

  it("rejects a __proto__ key smuggled in through JSON", () => {
    const json = JSON.stringify(played()).replace("{", '{"__proto__":{"polluted":true},');
    expect(parseGameRecord(JSON.parse(json))).toBeNull();
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it("rejects a missing key", () => {
    const { mistakes: _, ...rest } = played();
    expect(parseGameRecord(rest)).toBeNull();
  });

  it.each([
    ["id not a uuid", "id", "../../etc/passwd"],
    ["id with script", "id", "<script>alert(1)</script>"],
    ["unknown level", "level", "insane"],
    ["isDaily not boolean", "isDaily", "yes"],
    ["daily date on a regular game", "dailyDate", "2026-12-04"],
    ["short puzzle", "puzzle", "123"],
    ["puzzle with letters", "puzzle", `${CLASSIC_PUZZLE.slice(0, 80)}x`],
    ["solution not solving the puzzle", "solution", CLASSIC_SOLUTION.replace("5", "6")],
    ["seed out of range", "seed", -1],
    ["seed as a string", "seed", "7"],
    ["board with a changed given", "board", `9${CLASSIC_PUZZLE.slice(1)}`],
    ["board too long", "board", `${CLASSIC_PUZZLE}0`],
    ["notes of wrong length", "notes", [0, 0]],
    ["note mask too large", "notes", [1024, ...new Array(80).fill(0)]],
    ["hinted cell out of range", "hintedCells", [81]],
    ["hinted cell on a given", "hintedCells", [0]],
    ["moves not an array", "moves", "undo"],
    ["move of unknown type", "moves", [{ type: "teleport", before: [] }]],
    [
      "move with bad snapshot",
      "moves",
      [{ type: "place", before: [{ cell: 99, value: 1, notes: 0 }] }],
    ],
    ["unknown status", "status", "paused"],
    ["negative elapsed time", "elapsedMs", -1],
    ["fractional elapsed time", "elapsedMs", 1.5],
    ["infinite mistakes", "mistakes", Number.POSITIVE_INFINITY],
    ["wrong digits of wrong length", "wrongDigits", [0, 0]],
    ["wrong digits mask too large", "wrongDigits", [1024, ...new Array(80).fill(0)]],
    ["wrong digits as text", "wrongDigits", "4"],
    ["hints below hinted cells", "hintsUsed", 0],
    ["settings snapshot with extra key", "settingsSnapshot", { ...DEFAULT_SETTINGS, x: true }],
    ["createdAt as a date string", "createdAt", "2026-12-04"],
    ["updatedAt before createdAt", "updatedAt", 0],
    ["finishedAt while in progress", "finishedAt", TEST_NOW],
  ])("rejects a game with %s", (_, field, value) => {
    expect(parseGameRecord(withField(field, value))).toBeNull();
  });

  it("rejects a game whose wrong digits include the solution's digit", () => {
    const wrongDigits = new Array(81).fill(0);
    wrongDigits[2] = 1 << (Number(CLASSIC_SOLUTION.charAt(2)) - 1);
    expect(parseGameRecord(makeGame({ wrongDigits, mistakes: 1 }))).toBeNull();
  });

  it("rejects a game with more counted wrong digits than mistakes", () => {
    const wrongDigits = new Array(81).fill(0);
    wrongDigits[2] = 1 << (Number(CLASSIC_SOLUTION.charAt(2)) % 9);
    expect(parseGameRecord(makeGame({ wrongDigits, mistakes: 0 }))).toBeNull();
    expect(parseGameRecord(makeGame({ wrongDigits, mistakes: 1 }))).not.toBeNull();
  });

  it("gives games saved before schema version 4 no counted wrong digits", () => {
    const { wrongDigits: _, ...v3 } = makeGame({ mistakes: 2 });
    expect(parseGameRecord(migrateGameRecord(v3, 3))).toEqual(makeGame({ ...v3 }));
  });

  it("rejects a daily game with an impossible date", () => {
    expect(parseGameRecord(makeGame({ isDaily: true, dailyDate: "2026-02-30" }))).toBeNull();
  });

  it("accepts a game solved automatically", () => {
    expect(
      parseGameRecord(makeCompletedGame({ status: "auto_solved", finishedAt: TEST_NOW + 5 })),
    ).not.toBeNull();
  });

  it("rejects a game solved automatically whose board is not the solution", () => {
    expect(
      parseGameRecord(makeGame({ status: "auto_solved", finishedAt: TEST_NOW + 1 })),
    ).toBeNull();
  });

  it("rejects a game solved automatically without an end time", () => {
    expect(
      parseGameRecord(makeCompletedGame({ status: "auto_solved", finishedAt: null })),
    ).toBeNull();
  });

  it("rejects a game in progress whose puzzle has more than one solution", () => {
    const unfair = makeGame({ puzzle: TWO_SOLUTION_PUZZLE, board: TWO_SOLUTION_PUZZLE });
    expect(parseGameRecord(unfair)).toBeNull();
  });

  it("keeps a finished game whose puzzle has more than one solution in the history", () => {
    const finished = makeCompletedGame({ puzzle: TWO_SOLUTION_PUZZLE });
    expect(parseGameRecord(finished)).not.toBeNull();
  });

  it("rejects a completed game whose board is not solved", () => {
    expect(parseGameRecord(makeGame({ status: "completed", finishedAt: TEST_NOW + 1 }))).toBeNull();
  });

  it("rejects an oversized move history", () => {
    const moves = new Array(20_001).fill({ type: "note", before: [] });
    expect(parseGameRecord({ ...played(), moves })).toBeNull();
  });
});
