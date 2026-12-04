import { STATUS_LABELS } from "@/game/constants/game.constants";
import type { GameRecord } from "@/game/types/game.types";
import { formatDate, formatDuration } from "@/shared/utils/date.utils";
import { LEVEL_LABELS } from "@/sudoku/constants/sudoku.constants";
import "@/game/components/game-result/game-result.component.css";

/** Props accepted by {@link GameResult}. */
export interface GameResultProps {
  /** The game to summarise. */
  game: GameRecord;
  /** Which date to show: when the game was started (history) or finished (last results). */
  dateOf: "createdAt" | "finishedAt";
  /** Also show the mistakes count (history). */
  showMistakes?: boolean;
}

/**
 * One game as a compact line for lists: level (with Daily marker), date, status, time and hints
 * used, optionally mistakes.
 */
export function GameResult({ game, dateOf, showMistakes = false }: GameResultProps) {
  const date = game[dateOf] ?? game.createdAt;

  return (
    <span className="eink-game-result">
      <span className="eink-game-result__title">
        {LEVEL_LABELS[game.level]}
        {game.isDaily ? " · Daily" : ""}
      </span>
      <span>{formatDate(date)}</span>
      <span className="eink-game-result__status">{STATUS_LABELS[game.status]}</span>
      <span>{formatDuration(game.elapsedMs)}</span>
      <span>{`Hints ${game.hintsUsed}`}</span>
      {showMistakes && <span>{`Mistakes ${game.mistakes}`}</span>}
    </span>
  );
}
