import { useCallback, useState } from "react";
import { abandonGame, createGame } from "@/game/services/game.service";
import { useGameStore, useGameStoreApi } from "@/game/store/game-store.context";
import { unfinishedRegularGames } from "@/game/utils/game-list.utils";
import { useSettingsStoreApi } from "@/settings/store/settings-store.context";
import { useNavigation } from "@/shared/store/navigation.store";
import { useStockRefill } from "@/sudoku/hooks/use-stock-refill.hook";
import { usePuzzleSource } from "@/sudoku/store/puzzle-source.context";
import { obtainPuzzle } from "@/sudoku/store/puzzle-stock.store";
import type { Level } from "@/sudoku/types/sudoku.types";

/** What {@link useStartGame} returns. */
export interface UseStartGameReturn {
  /**
   * Whether starting a new game would abandon an unfinished regular game, so the UI must ask for
   * confirmation first.
   */
  needsConfirmation: boolean;
  /**
   * Starts a new game of a level and opens it: abandons any unfinished regular game (the Daily is
   * kept), takes a puzzle from the stock or generates one, then refills the stock in the background.
   * Resolves `false` (and changes nothing) when no puzzle could be generated.
   */
  startGame: (level: Level) => Promise<boolean>;
  /** Whether a puzzle is being prepared (only when the stock was empty). */
  preparing: boolean;
  /** Whether the last start failed. */
  failed: boolean;
}

/**
 * Starts new regular games. "New game" is instant with a filled stock; otherwise the puzzle is
 * generated in the worker while the UI stays responsive.
 *
 * @example
 * const { needsConfirmation, startGame } = useStartGame();
 * if (!needsConfirmation || confirmed) await startGame("medium");
 */
export function useStartGame(): UseStartGameReturn {
  const games = useGameStoreApi();
  const settings = useSettingsStoreApi();
  const source = usePuzzleSource();
  const refill = useStockRefill();
  const navigate = useNavigation((state) => state.navigate);
  const [preparing, setPreparing] = useState(false);
  const [failed, setFailed] = useState(false);
  const needsConfirmation = useGameStore((state) => unfinishedRegularGames(state.games).length > 0);

  const startGame = useCallback(
    async (level: Level) => {
      setFailed(false);
      setPreparing(true);
      try {
        const generated = await obtainPuzzle(source.stock, source.generator, level);
        const now = Date.now();
        const { addGame, updateGame, games: current } = games.getState();
        for (const unfinished of unfinishedRegularGames(current)) {
          updateGame(unfinished.id, (game) => abandonGame(game, now));
        }
        const game = createGame({
          id: crypto.randomUUID(),
          generated,
          dailyDate: null,
          settings: settings.getState().settings,
          now,
        });
        addGame(game);
        navigate({ name: "game", gameId: game.id });
        return true;
      } catch {
        setFailed(true);
        return false;
      } finally {
        setPreparing(false);
        void refill();
      }
    },
    [games, settings, source, refill, navigate],
  );

  return { needsConfirmation, startGame, preparing, failed };
}
