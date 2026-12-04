import { act } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { makeCompletedGame, makeGame, TEST_NOW } from "@/game/fixtures/game.fixtures";
import { DEFAULT_SETTINGS } from "@/settings/constants/settings.constants";
import { useDataTransfer } from "@/settings/hooks/use-data-transfer.hook";
import { createExport, serializeExport } from "@/settings/services/data-transfer.service";
import { renderAppHook } from "@/test/app-test.utils";

const backup = (games = [makeCompletedGame()], settings = DEFAULT_SETTINGS) =>
  new Blob([serializeExport(createExport(settings, games, TEST_NOW))]);

describe("useDataTransfer", () => {
  it("exports all games and settings as a dated JSON download", async () => {
    // The download is a browser boundary: capture the blob and the anchor instead of saving.
    const blobs: Blob[] = [];
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
      blobs.push(blob as Blob);
      return "blob:test";
    });
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const { result } = await renderAppHook(() => useDataTransfer(), {
      games: [makeGame(), makeCompletedGame()],
    });

    act(() => result.current.exportData());

    expect(click).toHaveBeenCalledTimes(1);
    expect(click.mock.contexts[0]).toHaveProperty(
      "download",
      expect.stringMatching(/^sudoblo-backup-\d{4}-\d{2}-\d{2}\.json$/),
    );
    const exported = JSON.parse(await (blobs[0] as Blob).text());
    expect(exported.games).toHaveLength(2);
    expect(result.current.message).toBe("Exported 2 games and your settings.");
  });

  it("holds a valid backup for confirmation without changing anything", async () => {
    const existing = makeGame();
    const { result, services } = await renderAppHook(() => useDataTransfer(), {
      games: [existing],
    });
    await act(() => result.current.chooseImportFile(backup()));
    expect(result.current.pendingGames).toBe(1);
    expect(result.current.message).toBeNull();
    expect(Object.keys(services.games.getState().games)).toEqual([existing.id]);
  });

  it("replaces all games and settings once the import is confirmed", async () => {
    const games = [makeCompletedGame(), makeGame()];
    const settings = { ...DEFAULT_SETTINGS, hints: false };
    const { result, services } = await renderAppHook(() => useDataTransfer(), {
      games: [makeGame()],
    });
    await act(() => result.current.chooseImportFile(backup(games, settings)));
    act(() => result.current.confirmImport());
    expect(Object.keys(services.games.getState().games).sort()).toEqual(
      games.map((g) => g.id).sort(),
    );
    expect(services.settings.getState().settings).toEqual(settings);
    expect(result.current.pendingGames).toBeNull();
    expect(result.current.message).toBe("Imported 2 games and the settings.");
  });

  it("changes nothing when the import is cancelled", async () => {
    const existing = makeGame();
    const { result, services } = await renderAppHook(() => useDataTransfer(), {
      games: [existing],
    });
    await act(() => result.current.chooseImportFile(backup()));
    act(() => result.current.cancelImport());
    act(() => result.current.confirmImport());
    expect(result.current.pendingGames).toBeNull();
    expect(Object.keys(services.games.getState().games)).toEqual([existing.id]);
  });

  it("does nothing when no file was chosen", async () => {
    const { result } = await renderAppHook(() => useDataTransfer());
    await act(() => result.current.chooseImportFile(undefined));
    expect(result.current.pendingGames).toBeNull();
    expect(result.current.message).toBeNull();
  });

  it.each([
    ["malformed JSON", "{ not json", "is not a Sudoblo backup"],
    ["an HTML payload", "<script>alert(1)</script>", "is not a Sudoblo backup"],
    ["a future schema", JSON.stringify({ app: "sudoblo", schemaVersion: 99 }), "different version"],
    [
      "tampered games",
      JSON.stringify({ ...createExport(DEFAULT_SETTINGS, [], TEST_NOW), games: [{ id: "x" }] }),
      "damaged or was modified",
    ],
  ])("rejects %s with a message and leaves data untouched", async (_, text, message) => {
    const existing = makeGame();
    const { result, services } = await renderAppHook(() => useDataTransfer(), {
      games: [existing],
    });
    await act(() => result.current.chooseImportFile(new Blob([text])));
    expect(result.current.message).toContain(message);
    expect(result.current.pendingGames).toBeNull();
    expect(Object.keys(services.games.getState().games)).toEqual([existing.id]);
  });
});
