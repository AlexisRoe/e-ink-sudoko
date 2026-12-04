import type { GameStore } from "@/game/store/game.store";
import type { SettingsStore } from "@/settings/store/settings.store";
import type { PuzzleSource } from "@/sudoku/store/puzzle-source.context";

/** Everything the app runs on: the persisted stores and the puzzle source. Tests build their own. */
export interface AppServices {
  /** All games ever started, persisted per game. */
  games: GameStore;
  /** The player's preferences, persisted. */
  settings: SettingsStore;
  /** Where new puzzles come from: the stock and the generator worker. */
  puzzles: PuzzleSource;
}
