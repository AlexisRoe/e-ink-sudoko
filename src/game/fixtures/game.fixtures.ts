import { createGame } from "@/game/services/game.service";
import type { GameRecord } from "@/game/types/game.types";
import { DEFAULT_SETTINGS } from "@/settings/constants/settings.constants";
import { CLASSIC_PUZZLE, CLASSIC_SOLUTION } from "@/sudoku/fixtures/sudoku.fixtures";

/** A fixed timestamp for tests (2026-05-28). */
export const TEST_NOW = 1_780_000_000_000;

let counter = 0;

/** A deterministic, valid UUID for tests. */
export function testUuid(n: number = ++counter): string {
  return `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
}

/**
 * A valid in-progress game on the classic puzzle, with any field overridden. Overrides are not
 * validated: combine them consistently (e.g. `completed` needs the solved board and `finishedAt`).
 */
export function makeGame(overrides: Partial<GameRecord> = {}): GameRecord {
  return {
    ...createGame({
      id: testUuid(),
      generated: { level: "beginner", puzzle: CLASSIC_PUZZLE, solution: CLASSIC_SOLUTION, seed: 1 },
      dailyDate: null,
      settings: DEFAULT_SETTINGS,
      now: TEST_NOW,
    }),
    ...overrides,
  };
}

/** A valid completed game that finished at `finishedAt` after `elapsedMs` of play. */
export function makeCompletedGame(overrides: Partial<GameRecord> = {}): GameRecord {
  return makeGame({
    board: CLASSIC_SOLUTION,
    status: "completed",
    finishedAt: TEST_NOW + 1000,
    updatedAt: TEST_NOW + 1000,
    elapsedMs: 60_000,
    ...overrides,
  });
}
