import { useCallback, useState } from "react";
import { type UseGameReturn, useGame } from "@/game/hooks/use-game.hook";
import { useStartGame } from "@/game/hooks/use-start-game.hook";
import { useGameStore } from "@/game/store/game-store.context";
import type { GameRecord } from "@/game/types/game.types";
import { useNavigate } from "@/shared/hooks/use-navigate.hook";
import { isNewBestTime } from "@/stats/services/stats.service";
import { LEVEL_LABELS } from "@/sudoku/constants/sudoku.constants";
import type { Level } from "@/sudoku/types/sudoku.types";

/** What {@link useGameScreen} returns: the board's state and input plus the screen's actions. */
export interface UseGameScreenReturn {
  /** Board state and input handling of the game, see `useGame`. */
  play: UseGameReturn;
  /**
   * Header text: "Notes mode" while notes mode is on, otherwise the level with Daily, Abandoned or
   * Solved automatically markers; empty when the game does not exist.
   */
  title: string;
  /** Whether the game was solved by the player; the finish panel replaces the controls. */
  completed: boolean;
  /** Whether the game was solved with "Solve puzzle"; the auto-solved panel replaces the controls. */
  autoSolved: boolean;
  /** Whether the game still takes input (it is in progress). */
  playable: boolean;
  /** Whether this completed game is the fastest of its level; `false` for unfinished games. */
  newBest: boolean;
  /** Whether the game menu is shown. */
  menuOpen: boolean;
  /** Shows the game menu. */
  openMenu: () => void;
  /** Hides the game menu. */
  closeMenu: () => void;
  /** Whether starting a new game abandons an unfinished regular game, which the menu must say. */
  newGameAbandons: boolean;
  /** Whether a new puzzle is being prepared because the stock was empty. */
  preparing: boolean;
  /** Whether the last attempt to start a new game failed. */
  failed: boolean;
  /** Closes the menu and starts a new game of the level, opening it when ready. */
  newGame: (level: Level) => void;
  /** Starts a new game of this game's level (from the finish and auto-solved panels). */
  playAgain: () => void;
  /** Marks the game abandoned and returns home. */
  abandon: () => void;
  /** Closes the menu and fills in the solution; the game ends as solved automatically. */
  solve: () => void;
  /** Shows the home screen. */
  goHome: () => void;
  /** Shows the settings; Back returns to this game. */
  openSettings: () => void;
  /** Shows How to play; Back returns to this game. */
  openHowToPlay: () => void;
}

function titleOf(game: GameRecord | undefined, notesMode: boolean): string {
  if (!game) return "";
  if (notesMode) return "Notes mode";
  return [
    game.isDaily ? "Daily · " : "",
    LEVEL_LABELS[game.level],
    game.status === "abandoned" ? " · Abandoned" : "",
    game.status === "auto_solved" ? " · Solved automatically" : "",
  ].join("");
}

/**
 * Everything the game screen shows and does: the board (see `useGame`), the header text, which
 * panel replaces the controls once the game is over, and the menu actions (new game, solve,
 * abandon, navigation). Abandon and solve are saved immediately, with the play time counted until then.
 *
 * @example
 * const screen = useGameScreen(gameId);
 * <Button onClick={screen.openMenu}>Menu</Button>
 */
export function useGameScreen(gameId: string): UseGameScreenReturn {
  const play = useGame(gameId);
  // Selects only the answer, so changes to other games never re-render the game screen.
  const newBest = useGameStore((state) => {
    const current = state.games[gameId];
    return current?.status === "completed"
      ? isNewBestTime(Object.values(state.games), current)
      : false;
  });
  const navigate = useNavigate();
  const { startGame, needsConfirmation, preparing, failed } = useStartGame();
  const [menuOpen, setMenuOpen] = useState(false);
  const { game } = play;
  const here = { name: "game", gameId } as const;
  const completed = game?.status === "completed";

  const newGame = useCallback(
    (level: Level) => {
      setMenuOpen(false);
      void startGame(level);
    },
    [startGame],
  );

  return {
    play,
    title: titleOf(game, play.notesMode),
    completed,
    autoSolved: game?.status === "auto_solved",
    playable: game?.status === "in_progress",
    newBest,
    menuOpen,
    openMenu: () => setMenuOpen(true),
    closeMenu: () => setMenuOpen(false),
    newGameAbandons: needsConfirmation,
    preparing,
    failed,
    newGame,
    playAgain: () => {
      if (game) void startGame(game.level);
    },
    abandon: () => {
      play.abandon();
      navigate({ name: "home" });
    },
    solve: () => {
      setMenuOpen(false);
      play.solve();
    },
    goHome: () => navigate({ name: "home" }),
    openSettings: () => navigate({ name: "settings", returnTo: here }),
    openHowToPlay: () => navigate({ name: "how-to-play", returnTo: here }),
  };
}
