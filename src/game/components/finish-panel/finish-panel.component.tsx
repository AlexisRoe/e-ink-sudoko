import { FINISH_MESSAGE, FINISH_TITLE, NEW_BEST_TIME_LABEL } from "@/game/constants/game.constants";
import type { GameRecord } from "@/game/types/game.types";
import { formatDuration } from "@/shared/utils/date.utils";
import { LEVEL_LABELS } from "@/sudoku/constants/sudoku.constants";
import { Button, Text, Title } from "@/ui/index";
import "@/game/components/finish-panel/finish-panel.component.css";

/** Props accepted by {@link FinishPanel}. */
export interface FinishPanelProps {
  /** The completed game whose level, time, hints and mistakes are shown. */
  game: GameRecord;
  /** Whether this completion is the fastest of its level. */
  newBest: boolean;
  /** Whether a new game is being prepared. */
  preparing: boolean;
  /** Starts a new game of the same level. */
  onNewGame: () => void;
  /** Returns to the home screen. */
  onHome: () => void;
}

/**
 * Shown in place of the controls once the player solved the puzzle (the game is already saved as
 * completed): congratulates them, says whether it was a new best time, and shows level, time, hints
 * used and mistakes, with New game (same level) and Home.
 */
export function FinishPanel({ game, newBest, preparing, onNewGame, onHome }: FinishPanelProps) {
  return (
    <section className="eink-finish-panel" aria-labelledby="eink-finish-panel-title">
      <Title size="2" id="eink-finish-panel-title">
        {FINISH_TITLE}
      </Title>
      <Text>
        {FINISH_MESSAGE}
        {newBest ? ` ${NEW_BEST_TIME_LABEL}.` : ""}
      </Text>
      <dl className="eink-finish-panel__facts">
        <div>
          <dt className="eink-finish-panel__fact-label">Level</dt>
          <dd className="eink-finish-panel__fact-value">
            {LEVEL_LABELS[game.level]}
            {game.isDaily ? " · Daily" : ""}
          </dd>
        </div>
        <div>
          <dt className="eink-finish-panel__fact-label">Time</dt>
          <dd className="eink-finish-panel__fact-value">{formatDuration(game.elapsedMs)}</dd>
        </div>
        <div>
          <dt className="eink-finish-panel__fact-label">Hints used</dt>
          <dd className="eink-finish-panel__fact-value">{game.hintsUsed}</dd>
        </div>
        <div>
          <dt className="eink-finish-panel__fact-label">Mistakes</dt>
          <dd className="eink-finish-panel__fact-value">{game.mistakes}</dd>
        </div>
      </dl>
      {preparing && <Text>Preparing a new puzzle…</Text>}
      <div className="eink-finish-panel__actions">
        <Button size="xl" fullWidth onClick={onNewGame} disabled={preparing} mono>
          New game
        </Button>
        <Button.Outlined size="xl" fullWidth onClick={onHome}>
          Home
        </Button.Outlined>
      </div>
    </section>
  );
}
