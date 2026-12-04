import { describe, expect, it } from "vitest";
import { makeCompletedGame, makeGame, TEST_NOW } from "@/game/fixtures/game.fixtures";
import { placeNumber, takeHint } from "@/game/services/game.service";
import type { GameRecord } from "@/game/types/game.types";
import {
  IMPORT_ERROR_MESSAGES,
  MAX_IMPORT_BYTES,
} from "@/settings/constants/data-transfer.constants";
import { DEFAULT_SETTINGS } from "@/settings/constants/settings.constants";
import {
  createExport,
  parseImport,
  readImportFile,
  serializeExport,
} from "@/settings/services/data-transfer.service";
import { TWO_SOLUTION_PUZZLE } from "@/sudoku/fixtures/sudoku.fixtures";

const settings = { ...DEFAULT_SETTINGS, showErrors: true };

/** When the imports in these tests happen: local noon of 2026-12-04, the sample Daily's day. */
const NOW = new Date(2026, 11, 4, 12).getTime();

function sampleGames() {
  let played = placeNumber(makeGame(), 2, 4, { autoRemoveNotes: true }, TEST_NOW);
  played = takeHint(played, settings, TEST_NOW).game;
  return [played, makeCompletedGame(), makeGame({ isDaily: true, dailyDate: "2026-12-04" })];
}

function exportText(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({ ...createExport(settings, sampleGames(), TEST_NOW), ...overrides });
}

describe("export and import", () => {
  it("imports a backup of schema version 1 and upgrades its settings and games", () => {
    const games = sampleGames();
    const strip = ({ dailyLevel: _level, notes: _notes, ...rest }: typeof settings) => rest;
    const text = JSON.stringify({
      ...createExport(settings, games, TEST_NOW),
      schemaVersion: 1,
      settings: strip(settings),
      games: games.map((game) => ({ ...game, settingsSnapshot: strip(game.settingsSnapshot) })),
    });
    const result = parseImport(text, NOW);
    expect(result).toEqual({ ok: true, settings, games: expect.any(Array) });
    if (!result.ok) return;
    expect(result.games.map((game) => game.settingsSnapshot.dailyLevel)).toEqual(
      games.map(() => DEFAULT_SETTINGS.dailyLevel),
    );
  });

  it("results in identical data after exporting and importing again", () => {
    const games = sampleGames();
    const result = parseImport(serializeExport(createExport(settings, games, TEST_NOW)), NOW);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.settings).toEqual(settings);
    expect([...result.games].sort((a, b) => a.id.localeCompare(b.id))).toEqual(
      [...games].sort((a, b) => a.id.localeCompare(b.id)),
    );
  });

  it("exports the same data to the same content", () => {
    const games = sampleGames();
    const a = serializeExport(createExport(settings, games, TEST_NOW));
    const b = serializeExport(createExport(settings, [...games].reverse(), TEST_NOW));
    expect(a).toBe(b);
  });

  it("imports an empty backup", () => {
    const result = parseImport(JSON.stringify(createExport(settings, [], TEST_NOW)), NOW);
    expect(result).toEqual({ ok: true, settings, games: [] });
  });
});

describe("parseImport rejects", () => {
  it.each([
    ["empty text", "", "not-json"],
    ["malformed JSON", '{"app":', "not-json"],
    ["plain text", "hello", "not-json"],
    ["a JSON array", "[]", "wrong-format"],
    ["JSON null", "null", "wrong-format"],
    ["another app's file", exportText({ app: "other" }), "wrong-format"],
    ["a newer schema version", exportText({ schemaVersion: 999 }), "unsupported-version"],
    ["schema version 0", exportText({ schemaVersion: 0 }), "unsupported-version"],
    ["a fractional schema version", exportText({ schemaVersion: 1.5 }), "unsupported-version"],
    ["a schema version as text", exportText({ schemaVersion: "2" }), "unsupported-version"],
    ["an extra top-level key", exportText({ admin: true }), "wrong-format"],
    ["a bad export date", exportText({ exportedAt: "today" }), "invalid-data"],
    ["invalid settings", exportText({ settings: { hints: "on" } }), "invalid-data"],
    ["games not an array", exportText({ games: {} }), "invalid-data"],
    [
      "one invalid game",
      exportText({ games: [makeGame(), { ...makeGame(), board: "x" }] }),
      "invalid-data",
    ],
    [
      "a script payload as id",
      exportText({ games: [{ ...makeGame(), id: "<script>x</script>" }] }),
      "invalid-data",
    ],
  ])("%s", (_, text, code) => {
    const result = parseImport(text, NOW);
    expect(result).toEqual({ ok: false, code, message: IMPORT_ERROR_MESSAGES[code as never] });
  });

  it("a game in progress whose puzzle has more than one solution", () => {
    const unfair = makeGame({ puzzle: TWO_SOLUTION_PUZZLE, board: TWO_SOLUTION_PUZZLE });
    const result = parseImport(exportText({ games: [unfair] }), NOW);
    expect(result).toMatchObject({ ok: false, code: "invalid-data" });
  });

  it("duplicate game ids", () => {
    const game = makeGame();
    expect(parseImport(exportText({ games: [game, game] }), NOW)).toMatchObject({
      ok: false,
      code: "invalid-data",
    });
  });

  it("a __proto__ key, without polluting objects", () => {
    const text = exportText().replace("{", '{"__proto__":{"isAdmin":true},');
    expect(parseImport(text, NOW)).toMatchObject({ ok: false, code: "wrong-format" });
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  it("oversized text", () => {
    expect(parseImport(" ".repeat(MAX_IMPORT_BYTES + 1), NOW)).toMatchObject({
      ok: false,
      code: "too-large",
    });
  });
});

describe("readImportFile", () => {
  it("reads and validates a backup file", async () => {
    const file = new Blob([serializeExport(createExport(settings, [], TEST_NOW))]);
    await expect(readImportFile(file, NOW)).resolves.toMatchObject({ ok: true });
  });

  it("rejects an oversized file without reading it", async () => {
    const file = { size: MAX_IMPORT_BYTES + 1, text: () => Promise.reject(new Error("read")) };
    await expect(readImportFile(file as unknown as Blob, NOW)).resolves.toMatchObject({
      ok: false,
      code: "too-large",
    });
  });

  it("rejects an unreadable file", async () => {
    const file = { size: 10, text: () => Promise.reject(new Error("read")) };
    await expect(readImportFile(file as unknown as Blob, NOW)).resolves.toMatchObject({
      ok: false,
      code: "not-json",
    });
  });
});

describe("parseImport unfinished games", () => {
  /** An open Daily of a date; `puzzle` and `solution` may be overridden. */
  const openDaily = (dailyDate: string, overrides: Partial<GameRecord> = {}) =>
    makeGame({ isDaily: true, dailyDate, ...overrides });
  const importGames = (games: GameRecord[]) =>
    parseImport(JSON.stringify(createExport(settings, games, TEST_NOW)), NOW);

  it("closes Dailies left open since before yesterday as abandoned, like the app does", () => {
    const old = openDaily("2026-12-02", { elapsedMs: 42_000 });
    const result = importGames([old]);
    expect(result.ok && result.games[0]).toMatchObject({
      id: old.id,
      status: "abandoned",
      finishedAt: NOW,
      board: old.board,
      elapsedMs: 42_000,
    });
  });

  it("does not re-check the puzzle of an old Daily it closes", () => {
    const unfair = openDaily("2025-01-01", {
      puzzle: TWO_SOLUTION_PUZZLE,
      board: TWO_SOLUTION_PUZZLE,
    });
    const result = importGames([unfair]);
    expect(result.ok && result.games[0]?.status).toBe("abandoned");
  });

  it("keeps the open Dailies of yesterday, today and tomorrow open", () => {
    const days = ["2026-12-03", "2026-12-04", "2026-12-05"];
    const result = importGames(days.map((day) => openDaily(day)));
    expect(result.ok && result.games.map((game) => game.status)).toEqual([
      "in_progress",
      "in_progress",
      "in_progress",
    ]);
  });

  it.each([
    ["two unfinished regular games", () => [makeGame(), makeGame()]],
    [
      "two unfinished Dailies of one date",
      () => [openDaily("2026-12-04"), openDaily("2026-12-04")],
    ],
    ["an unfinished Daily dated after tomorrow", () => [openDaily("2026-12-06")]],
    ["thousands of unfinished games", () => Array.from({ length: 2_000 }, () => makeGame())],
  ])("rejects %s before checking any puzzle", (_, games) => {
    expect(importGames(games())).toMatchObject({ ok: false, code: "invalid-data" });
  });

  it("accepts one unfinished regular game next to finished ones", () => {
    const result = importGames([
      makeGame(),
      makeCompletedGame(),
      makeGame({ status: "abandoned", finishedAt: TEST_NOW }),
    ]);
    expect(result.ok).toBe(true);
  });
});

describe("parseImport size", () => {
  it("counts bytes, not characters", () => {
    // Two bytes per character in UTF-8: few enough characters, too many bytes.
    const text = "é".repeat(MAX_IMPORT_BYTES / 2 + 1);
    expect(text.length).toBeLessThanOrEqual(MAX_IMPORT_BYTES);
    expect(parseImport(text, NOW)).toMatchObject({ ok: false, code: "too-large" });
  });
});
