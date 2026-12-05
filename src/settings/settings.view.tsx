import { type ChangeEvent, useCallback, useRef, useState } from "react";
import { RefreshScreen } from "@/settings/components/refresh-screen/refresh-screen.component";
import { SETTING_TEXTS, TOGGLE_SETTING_KEYS } from "@/settings/constants/settings.constants";
import { useDataTransfer } from "@/settings/hooks/use-data-transfer.hook";
import { usePreferences } from "@/settings/hooks/use-preferences.hook";
import {
  APP_BUILD_TIME,
  APP_COMMIT,
  APP_NAME,
  APP_VERSION,
} from "@/shared/constants/app.constants";
import { useNavigate } from "@/shared/hooks/use-navigate.hook";
import type { Route } from "@/shared/types/navigation.types";
import { formatDateTime } from "@/shared/utils/date.utils";
import { LEVEL_LABELS, LEVELS } from "@/sudoku/constants/sudoku.constants";
import { Button, Modal, Screen, Select, Text, Title, Toggle } from "@/ui/index";
import "@/settings/settings.view.css";

/** Props accepted by {@link SettingsView}. */
export interface SettingsViewProps {
  /** Where "Back" goes, e.g. the game the settings were opened from. */
  returnTo: Route;
}

/**
 * The settings screen: the preferences (applied and saved immediately, also mid-game), Refresh
 * screen, Export and Import of all data, and the app's name, version, commit and build time. An
 * import is validated completely and confirmed before it replaces anything; a rejected file
 * changes nothing.
 */
export function SettingsView({ returnTo }: SettingsViewProps) {
  const { settings, setToggle, setDailyLevel } = usePreferences();
  const transfer = useDataTransfer();
  const navigate = useNavigate();
  const fileInput = useRef<HTMLInputElement>(null);
  const [refreshing, setRefreshing] = useState(false);
  const stopRefreshing = useCallback(() => setRefreshing(false), []);

  const chooseImportFile = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Clearing the input lets the player pick the same file again after fixing it.
    event.target.value = "";
    void transfer.chooseImportFile(file);
  };

  return (
    <Screen title="Settings" onBack={() => navigate(returnTo)}>
      <section className="eink-settings__section" aria-label="Preferences">
        {TOGGLE_SETTING_KEYS.map((key) => (
          <div key={key} className="eink-settings__setting">
            <Toggle checked={settings[key]} onChange={(value) => setToggle(key, value)}>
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
            onChange={setDailyLevel}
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
        <Button.Outlined size="xl" fullWidth onClick={transfer.exportData}>
          Export data
        </Button.Outlined>
        <Button.Outlined size="xl" fullWidth onClick={() => fileInput.current?.click()}>
          Import data
        </Button.Outlined>
        <input
          ref={fileInput}
          type="file"
          accept="application/json,.json"
          hidden
          aria-label="Backup file to import"
          onChange={chooseImportFile}
        />
        {transfer.message && (
          <Text role="status" className="eink-settings__message">
            {transfer.message}
          </Text>
        )}
      </section>

      <section className="eink-settings__section" aria-labelledby="eink-settings-about">
        <Title size="3" id="eink-settings-about">
          About
        </Title>
        <dl className="eink-settings__about">
          <div>
            <dt className="eink-settings__about-label">Name</dt>
            <dd className="eink-settings__about-value">{APP_NAME}</dd>
          </div>
          <div>
            <dt className="eink-settings__about-label">Version</dt>
            <dd className="eink-settings__about-value">{APP_VERSION}</dd>
          </div>
          <div>
            <dt className="eink-settings__about-label">Commit</dt>
            <dd className="eink-settings__about-value">{APP_COMMIT}</dd>
          </div>
          <div>
            <dt className="eink-settings__about-label">Built</dt>
            <dd className="eink-settings__about-value">{formatDateTime(APP_BUILD_TIME)}</dd>
          </div>
        </dl>
      </section>

      <Modal
        open={transfer.pendingGames !== null}
        size="sm"
        overlay="transparent"
        title="Replace all data?"
        aria-label="Replace all data?"
        onClosed={transfer.cancelImport}
        onAccept={transfer.confirmImport}
      >
        <Text>
          {`All games and settings on this device are replaced by the backup (${transfer.pendingGames ?? 0} games).`}
        </Text>
        <Modal.CloseButton className="eink-settings__dialog-button">Cancel</Modal.CloseButton>
        <Modal.ActionButton className="eink-settings__dialog-button">Replace</Modal.ActionButton>
      </Modal>

      <RefreshScreen active={refreshing} onDone={stopRefreshing} />
    </Screen>
  );
}
