import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { makeCompletedGame, makeGame, TEST_NOW } from "@/game/fixtures/game.fixtures";
import { DEFAULT_SETTINGS, REFRESH_FLASH_PHASE_MS } from "@/settings/constants/settings.constants";
import { createExport, serializeExport } from "@/settings/services/data-transfer.service";
import { APP_BUILD_TIME, APP_COMMIT, APP_VERSION } from "@/shared/constants/app.constants";
import { useNavigation } from "@/shared/store/navigation.store";
import { formatDateTime, localDateKey } from "@/shared/utils/date.utils";
import { createTestServices, flushWrites, renderApp } from "@/test/app-test.utils";

async function openSettings(
  options: Parameters<typeof renderApp>[0] = {},
  services = createTestServices(),
) {
  const result = await renderApp(options, services);
  await userEvent.click(screen.getByRole("button", { name: "Settings" }));
  return result;
}

const fileInput = () => screen.getByLabelText("Backup file to import") as HTMLInputElement;

describe("Settings screen", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("shows the six on/off settings with their defaults", async () => {
    await openSettings();
    expect(screen.getAllByRole("switch")).toHaveLength(6);
    expect(screen.getByRole("switch", { name: "Show conflicts" })).not.toBeChecked();
    expect(screen.getByRole("switch", { name: "Hints" })).toBeChecked();
    expect(screen.getByRole("switch", { name: "Notes" })).toBeChecked();
    expect(screen.getByRole("switch", { name: "Show errors" })).not.toBeChecked();
    expect(screen.getByRole("switch", { name: "Auto-remove notes" })).toBeChecked();
    expect(screen.getByRole("switch", { name: "Highlight same number" })).toBeChecked();
  });

  it("offers the daily level as a dropdown, Medium by default, and saves the choice", async () => {
    const services = createTestServices();
    await openSettings({}, services);
    const trigger = screen.getByRole("button", { name: "Daily level" });
    expect(trigger).toHaveAttribute("aria-haspopup", "listbox");
    expect(trigger).toHaveTextContent("Medium");
    await userEvent.click(trigger);
    const options = within(screen.getByRole("listbox")).getAllByRole("option");
    expect(options.map((option) => option.textContent)).toEqual(["Beginner", "Medium", "Expert"]);
    await userEvent.click(screen.getByRole("option", { name: "Expert" }));
    expect(services.settings.getState().settings.dailyLevel).toBe("expert");
    expect(screen.getByRole("button", { name: "Daily level" })).toHaveTextContent("Expert");
  });

  it("applies a change immediately and keeps it after an app restart", async () => {
    const services = createTestServices();
    const { unmount } = await openSettings({}, services);
    await userEvent.click(screen.getByRole("switch", { name: "Show errors" }));
    expect(services.settings.getState().settings.showErrors).toBe(true);
    unmount();
    await flushWrites(services.dbName);

    await openSettings({}, createTestServices(services.dbName));
    expect(screen.getByRole("switch", { name: "Show errors" })).toBeChecked();
  });

  it("shows the app name, version, commit and build time under About", async () => {
    await openSettings();
    const about = screen.getByRole("region", { name: "About" });
    expect(about).toHaveTextContent("NameSudoblo");
    expect(about).toHaveTextContent(`Version${APP_VERSION}`);
    expect(about).toHaveTextContent(`Commit${APP_COMMIT}`);
    expect(about).toHaveTextContent(`Built${formatDateTime(APP_BUILD_TIME)}`);
  });

  it("goes back to where it was opened from", async () => {
    await openSettings();
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(screen.getByRole("heading", { name: "Sudoblo" })).toBeInTheDocument();
  });

  it("flashes the screen black, then white, then returns to normal", async () => {
    await openSettings();
    vi.useFakeTimers();
    act(() => {
      screen.getByRole("button", { name: "Refresh screen" }).click();
    });
    const flash = () => document.querySelector(".eink-refresh-screen");
    expect(flash()).toHaveAttribute("data-phase", "black");
    act(() => vi.advanceTimersByTime(REFRESH_FLASH_PHASE_MS));
    expect(flash()).toHaveAttribute("data-phase", "white");
    act(() => vi.advanceTimersByTime(REFRESH_FLASH_PHASE_MS));
    expect(flash()).toBeNull();
  });

  describe("Export and import", () => {
    it("exports all games and settings as a JSON download", async () => {
      // The download itself is a browser boundary: capture the blob instead of saving a file.
      const blobs: Blob[] = [];
      vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
        blobs.push(blob as Blob);
        return "blob:test";
      });
      vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
      vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
      const games = [makeGame(), makeCompletedGame()];
      await openSettings({ games });
      await userEvent.click(screen.getByRole("button", { name: "Export data" }));
      expect(screen.getByRole("status")).toHaveTextContent("Exported 2 games");
      const exported = JSON.parse(await (blobs[0] as Blob).text());
      expect(exported).toMatchObject({ app: "sudoblo", settings: DEFAULT_SETTINGS });
      expect(exported.games).toHaveLength(2);
    });

    it("imports a valid backup after confirmation and restores identical data", async () => {
      const backupGames = [
        makeCompletedGame(),
        // Today's Daily: import abandons Dailies older than yesterday, so a fixed date would expire.
        makeGame({ isDaily: true, dailyDate: localDateKey(new Date()) }),
      ];
      const backupSettings = { ...DEFAULT_SETTINGS, hints: false, showErrors: true };
      const text = serializeExport(createExport(backupSettings, backupGames, TEST_NOW));
      const { services } = await openSettings({ games: [makeGame()] });

      await userEvent.upload(
        fileInput(),
        new File([text], "backup.json", { type: "application/json" }),
      );
      const dialog = await screen.findByRole("dialog", { name: "Replace all data?" });
      await userEvent.click(within(dialog).getByRole("button", { name: "Replace" }));

      expect(screen.getByRole("status")).toHaveTextContent("Imported 2 games");
      expect(services.settings.getState().settings).toEqual(backupSettings);
      const restored = Object.values(services.games.getState().games);
      expect(serializeExport(createExport(backupSettings, restored, TEST_NOW))).toBe(text);
    });

    it("changes nothing when the import is cancelled", async () => {
      const existing = makeGame();
      const text = serializeExport(createExport(DEFAULT_SETTINGS, [], TEST_NOW));
      const { services } = await openSettings({ games: [existing] });
      await userEvent.upload(fileInput(), new File([text], "backup.json"));
      await userEvent.click(await screen.findByRole("button", { name: "Cancel" }));
      expect(Object.keys(services.games.getState().games)).toEqual([existing.id]);
    });

    it.each([
      ["malformed", "{ not json", "is not a Sudoblo backup"],
      ["wrong schema", JSON.stringify({ app: "sudoblo", schemaVersion: 99 }), "different version"],
      [
        "tampered",
        JSON.stringify({ ...createExport(DEFAULT_SETTINGS, [], TEST_NOW), games: [{ id: "x" }] }),
        "damaged or was modified",
      ],
    ])(
      "rejects a %s file with a clear message and leaves existing data untouched",
      async (_, text, message) => {
        const existing = makeGame();
        const { services } = await openSettings({
          games: [existing],
          settings: { showErrors: true },
        });
        const before = structuredClone({
          games: services.games.getState().games,
          settings: services.settings.getState().settings,
        });
        await userEvent.upload(fileInput(), new File([text], "backup.json"));
        expect(await screen.findByRole("status")).toHaveTextContent(message);
        expect(screen.getByRole("status")).toHaveTextContent("Nothing was changed.");
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        expect({
          games: services.games.getState().games,
          settings: services.settings.getState().settings,
        }).toEqual(before);
      },
    );

    it("rejects an oversized file", async () => {
      await openSettings();
      const huge = new File(["x"], "huge.json");
      Object.defineProperty(huge, "size", { value: 50 * 1024 * 1024 });
      await userEvent.upload(fileInput(), huge);
      expect(await screen.findByRole("status")).toHaveTextContent("too large");
    });
  });
});

describe("Settings from a game", () => {
  it("returns to the game it was opened from", async () => {
    const game = makeGame();
    await renderApp({ games: [game] });
    useNavigation
      .getState()
      .navigate({ name: "settings", returnTo: { name: "game", gameId: game.id } });
    await userEvent.click(await screen.findByRole("button", { name: "Back" }));
    expect(screen.getByRole("grid", { name: "Puzzle" })).toBeInTheDocument();
  });
});
