import type { GameStore } from "@/game/game.store";
import type { SettingsStore } from "@/settings/settings.store";
import type { PuzzleSource } from "@/sudoku/puzzle-source.context";

/** Everything the app runs on: the persisted stores and the puzzle source. Tests build their own. */
export interface AppServices {
  games: GameStore;
  settings: SettingsStore;
  puzzles: PuzzleSource;
}
