import { type ChangeEvent, useCallback, useRef, useState } from "react";
import { useGameStoreApi } from "@/game/game-store.context";
import { EXPORT_FILE_PREFIX } from "@/settings/data-transfer.constants";
import { createExport, readImportFile, serializeExport } from "@/settings/data-transfer.service";
import type { ImportResult } from "@/settings/data-transfer.types";
import { RefreshScreen } from "@/settings/refresh-screen.component";
import { SETTING_TEXTS, TOGGLE_SETTING_KEYS } from "@/settings/settings.constants";
import { useSettingsStore, useSettingsStoreApi } from "@/settings/settings-store.context";
import {
  APP_BUILD_TIME,
  APP_COMMIT,
  APP_NAME,
  APP_VERSION,
} from "@/shared/constants/app.constants";
import { useNavigation } from "@/shared/navigation/navigation.store";
import type { Route } from "@/shared/navigation/navigation.types";
import { formatDateTime, localDateKey } from "@/shared/utils/date.utils";
import { LEVEL_LABELS, LEVELS } from "@/sudoku/sudoku.constants";
import { isLevel } from "@/sudoku/sudoku.schema";
import { Button, downloadFile, Modal, Select, Text, Title, Toggle } from "@/ui/index";
import "@/settings/settings.view.css";

/** Props accepted by {@link SettingsView}. */
export interface SettingsViewProps {
  /** Where "Back" goes, e.g. the game the settings were opened from. */
  returnTo: Route;
}

type PendingImport = Extract<ImportResult, { ok: true }>;

/**
 * The settings screen: the preferences (applied and saved immediately, also mid-game), Refresh
 * screen, Export and Import of all data, and the app's name, version, commit and build time. An
 * import is validated completely and confirmed before it replaces anything; a rejected file
 * changes nothing.
 */
export function SettingsView({ returnTo }: SettingsViewProps) {
  const settings = useSettingsStore((state) => state.settings);
  const setSetting = useSettingsStore((state) => state.setSetting);
  const settingsStore = useSettingsStoreApi();
  const gameStore = useGameStoreApi();
  const navigate = useNavigation((state) => state.navigate);
  const fileInput = useRef<HTMLInputElement>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, setPending] = useState<PendingImport | null>(null);
  const stopRefreshing = useCallback(() => setRefreshing(false), []);

  const exportData = () => {
    const file = createExport(
      settingsStore.getState().settings,
      Object.values(gameStore.getState().games),
      Date.now(),
    );
    downloadFile(
      serializeExport(file),
      `${EXPORT_FILE_PREFIX}-${localDateKey(new Date())}.json`,
      "application/json",
    );
    setMessage(`Exported ${file.games.length} games and your settings.`);
  };

  const chooseImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const result = await readImportFile(file);
    if (result.ok) {
      setMessage(null);
      setPending(result);
    } else {
      setMessage(result.message);
    }
  };

  const confirmImport = () => {
    if (!pending) return;
    gameStore.getState().replaceGames(pending.games);
    settingsStore.getState().replaceSettings(pending.settings);
    setMessage(`Imported ${pending.games.length} games and the settings.`);
    setPending(null);
  };

  return (
    <main className="eink-settings">
      <header className="eink-settings__header">
        <Button.Naked size="xl" iconLeft="arrow-left" onClick={() => navigate(returnTo)}>
          Back
        </Button.Naked>
        <Title size="1">Settings</Title>
      </header>

      <section className="eink-settings__section" aria-label="Preferences">
        {TOGGLE_SETTING_KEYS.map((key) => (
          <div key={key} className="eink-settings__setting">
            <Toggle checked={settings[key]} onChange={(value) => setSetting(key, value)}>
              {SETTING_TEXTS[key].label}
            </Toggle>
            <Text className="eink-settings__description">{SETTING_TEXTS[key].description}</Text>
          </div>
        ))}
        <div className="eink-settings__setting">
          <Select
            label={SETTING_TEXTS.dailyLevel.label}
            placeholder={LEVEL_LABELS[settings.dailyLevel]}
            value={settings.dailyLevel}
            onChange={(value) => {
              if (isLevel(value)) setSetting("dailyLevel", value);
            }}
          >
            {LEVELS.map((level) => (
              <Select.Option key={level} value={level}>
                {LEVEL_LABELS[level]}
              </Select.Option>
            ))}
          </Select>
          <Text className="eink-settings__description">{SETTING_TEXTS.dailyLevel.description}</Text>
        </div>
      </section>

      <section className="eink-settings__section" aria-label="Screen and data">
        <Button.Outlined size="xl" fullWidth onClick={() => setRefreshing(true)}>
          Refresh screen
        </Button.Outlined>
        <Button.Outlined size="xl" fullWidth onClick={exportData}>
          Export data
        </Button.Outlined>
        <Button.Outlined size="xl" fullWidth onClick={() => fileInput.current?.click()}>
          Import data
        </Button.Outlined>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          className="eink-settings__file-input"
          aria-label="Backup file to import"
          onChange={(event) => void chooseImportFile(event)}
        />
        {message && (
          <Text role="status" className="eink-settings__message">
            {message}
          </Text>
        )}
      </section>

      <section className="eink-settings__section" aria-labelledby="eink-settings-about">
        <Title size="3" id="eink-settings-about">
          About
        </Title>
        <dl className="eink-settings__about">
          <div>
            <dt>Name</dt>
            <dd>{APP_NAME}</dd>
          </div>
          <div>
            <dt>Version</dt>
            <dd>{APP_VERSION}</dd>
          </div>
          <div>
            <dt>Commit</dt>
            <dd>{APP_COMMIT}</dd>
          </div>
          <div>
            <dt>Built</dt>
            <dd>{formatDateTime(APP_BUILD_TIME)}</dd>
          </div>
        </dl>
      </section>

      <Modal
        open={pending !== null}
        size="sm"
        overlay="transparent"
        title="Replace all data?"
        aria-label="Replace all data?"
        onClosed={() => setPending(null)}
        onAccept={confirmImport}
      >
        <Text>
          {`All games and settings on this device are replaced by the backup (${pending?.games.length ?? 0} games).`}
        </Text>
        <Modal.CloseButton className="eink-settings__dialog-button">Cancel</Modal.CloseButton>
        <Modal.ActionButton className="eink-settings__dialog-button">Replace</Modal.ActionButton>
      </Modal>

      <RefreshScreen active={refreshing} onDone={stopRefreshing} />
    </main>
  );
}
