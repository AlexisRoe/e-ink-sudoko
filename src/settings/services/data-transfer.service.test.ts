import { describe, expect, it } from "vitest";
import { makeCompletedGame, makeGame, TEST_NOW } from "@/game/fixtures/game.fixtures";
import { placeNumber, takeHint } from "@/game/services/game.service";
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
    const result = parseImport(text);
    expect(result).toEqual({ ok: true, settings, games: expect.any(Array) });
    if (!result.ok) return;
    expect(result.games.map((game) => game.settingsSnapshot.dailyLevel)).toEqual(
      games.map(() => DEFAULT_SETTINGS.dailyLevel),
    );
  });

  it("results in identical data after exporting and importing again", () => {
    const games = sampleGames();
    const result = parseImport(serializeExport(createExport(settings, games, TEST_NOW)));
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
    const result = parseImport(JSON.stringify(createExport(settings, [], TEST_NOW)));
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
    const result = parseImport(text);
    expect(result).toEqual({ ok: false, code, message: IMPORT_ERROR_MESSAGES[code as never] });
  });

  it("a game in progress whose puzzle has more than one solution", () => {
    const unfair = makeGame({ puzzle: TWO_SOLUTION_PUZZLE, board: TWO_SOLUTION_PUZZLE });
    const result = parseImport(exportText({ games: [unfair] }));
    expect(result).toMatchObject({ ok: false, code: "invalid-data" });
  });

  it("duplicate game ids", () => {
    const game = makeGame();
    expect(parseImport(exportText({ games: [game, game] }))).toMatchObject({
      ok: false,
      code: "invalid-data",
    });
  });

  it("a __proto__ key, without polluting objects", () => {
    const text = exportText().replace("{", '{"__proto__":{"isAdmin":true},');
    expect(parseImport(text)).toMatchObject({ ok: false, code: "wrong-format" });
    expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
  });

  it("oversized text", () => {
    expect(parseImport(" ".repeat(MAX_IMPORT_BYTES + 1))).toMatchObject({
      ok: false,
      code: "too-large",
    });
  });
});

describe("readImportFile", () => {
  it("reads and validates a backup file", async () => {
    const file = new Blob([serializeExport(createExport(settings, [], TEST_NOW))]);
    await expect(readImportFile(file)).resolves.toMatchObject({ ok: true });
  });

  it("rejects an oversized file without reading it", async () => {
    const file = { size: MAX_IMPORT_BYTES + 1, text: () => Promise.reject(new Error("read")) };
    await expect(readImportFile(file as unknown as Blob)).resolves.toMatchObject({
      ok: false,
      code: "too-large",
    });
  });

  it("rejects an unreadable file", async () => {
    const file = { size: 10, text: () => Promise.reject(new Error("read")) };
    await expect(readImportFile(file as unknown as Blob)).resolves.toMatchObject({
      ok: false,
      code: "not-json",
    });
  });
});
