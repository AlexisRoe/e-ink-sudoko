import { useState } from "react";
import { AutoSolvedPanel } from "@/game/auto-solved-panel.component";
import { FinishPanel } from "@/game/finish-panel.component";
import { abandonGame, autoSolveGame } from "@/game/game.service";
import { GameMenu } from "@/game/game-menu.component";
import { useGameStore, useGameStoreApi } from "@/game/game-store.context";
import { NumberModal } from "@/game/number-modal.component";
import { useGame } from "@/game/use-game.hook";
import { useStartGame } from "@/game/use-start-game.hook";
import { useNavigation } from "@/shared/navigation/navigation.store";
import { isNewBestTime } from "@/stats/stats.service";
import { LEVEL_LABELS } from "@/sudoku/sudoku.constants";
import type { Level } from "@/sudoku/sudoku.types";
import { Button, NumberPad, SudokuBoard, Text } from "@/ui/index";
import "@/game/game.view.css";

/** Props accepted by {@link GameView}. */
export interface GameViewProps {
  gameId: string;
}

/**
 * The game screen (portrait, top to bottom): header with level (or "Notes mode" while notes mode is
 * on, together with a dashed board border) and menu, the board, the number row and the tool row
 * (Undo, Erase, Notes, Hint; Notes and Hint only when enabled in the settings). There is no visible
 * timer. Once solved, the controls are replaced by the finish panel; after "Solve puzzle" the board
 * stays for inspection with the starting numbers inverted, and the controls are replaced by the
 * auto-solved panel.
 */
export function GameView({ gameId }: GameViewProps) {
  const view = useGame(gameId);
  const store = useGameStoreApi();
  const allGames = useGameStore((state) => state.games);
  const navigate = useNavigation((state) => state.navigate);
  const { startGame, needsConfirmation, preparing, failed } = useStartGame();
  const [menuOpen, setMenuOpen] = useState(false);
  const { game } = view;

  if (!game) {
    return (
      <main className="eink-game">
        <Text>This game no longer exists.</Text>
        <Button size="xl" onClick={() => navigate({ name: "home" })}>
          Home
        </Button>
      </main>
    );
  }

  const here = { name: "game", gameId } as const;
  const completed = game.status === "completed";
  const autoSolved = game.status === "auto_solved";
  const playable = game.status === "in_progress";
  const newGame = async (level: Level) => {
    setMenuOpen(false);
    await startGame(level);
  };

  return (
    <main className="eink-game">
      <header className="eink-game__header">
        <Text as="span" className="eink-game__level">
          {view.notesMode ? (
            "Notes mode"
          ) : (
            <>
              {game.isDaily ? "Daily · " : ""}
              {LEVEL_LABELS[game.level]}
              {game.status === "abandoned" ? " · Abandoned" : ""}
              {autoSolved ? " · Solved automatically" : ""}
            </>
          )}
        </Text>
        <Button.Outlined size="xl" onClick={() => setMenuOpen(true)}>
          Menu
        </Button.Outlined>
      </header>

      <SudokuBoard
        label="Puzzle"
        values={view.values}
        givens={view.givens}
        notes={view.visibleNotes}
        hinted={view.hinted}
        errors={view.errors}
        inverted={autoSolved ? view.givens : undefined}
        selectedCell={view.selectedCell}
        highlightDigit={view.highlightDigit}
        notesMode={view.notesMode}
        onCellPress={view.pressCell}
      />

      {failed && <Text>A new puzzle could not be prepared. Please try again.</Text>}

      {autoSolved ? (
        <AutoSolvedPanel
          preparing={preparing}
          onNewGame={() => void startGame(game.level)}
          onHome={() => navigate({ name: "home" })}
        />
      ) : completed ? (
        <FinishPanel
          game={game}
          newBest={isNewBestTime(Object.values(allGames), game)}
          preparing={preparing}
          onNewGame={() => void startGame(game.level)}
          onHome={() => navigate({ name: "home" })}
        />
      ) : (
        <>
          <NumberPad
            label="Numbers"
            remaining={view.remaining}
            selectedDigit={view.selectedDigit}
            onDigitPress={view.pressDigit}
            disabled={!playable}
          />
          <div className="eink-game__tools">
            <Button.Outlined size="xl" fullWidth onClick={view.undo} disabled={!playable} mono>
              Undo
            </Button.Outlined>
            <Button.Outlined size="xl" fullWidth onClick={view.erase} disabled={!playable} mono>
              Erase
            </Button.Outlined>
            {view.settings.notes &&
              (view.notesMode ? (
                <Button
                  size="xl"
                  fullWidth
                  aria-pressed
                  onClick={view.toggleNotesMode}
                  disabled={!playable}
                  mono
                >
                  Notes
                </Button>
              ) : (
                <Button.Outlined
                  size="xl"
                  fullWidth
                  aria-pressed={false}
                  onClick={view.toggleNotesMode}
                  disabled={!playable}
                  mono
                >
                  Notes
                </Button.Outlined>
              ))}
            {view.settings.hints && (
              <Button.Outlined
                size="xl"
                fullWidth
                onClick={view.hint}
                disabled={!view.canHint}
                mono
              >
                {`Hint ${view.hintsLeft}`}
              </Button.Outlined>
            )}
          </div>
          {preparing && <Text>Preparing a new puzzle…</Text>}
        </>
      )}

      <NumberModal
        cell={view.modalCell}
        notesMode={view.notesMode}
        onChoose={view.chooseInModal}
        onErase={view.eraseInModal}
        onClose={view.closeModal}
      />
      <GameMenu
        open={menuOpen}
        canAbandon={playable}
        newGameAbandons={needsConfirmation}
        onClose={() => setMenuOpen(false)}
        onSettings={() => navigate({ name: "settings", returnTo: here })}
        onHowToPlay={() => navigate({ name: "how-to-play", returnTo: here })}
        onNewGame={(level) => void newGame(level)}
        onAbandon={() => {
          store.getState().updateGame(gameId, (g) => abandonGame(g, Date.now()));
          navigate({ name: "home" });
        }}
        onSolve={() => {
          setMenuOpen(false);
          store.getState().updateGame(gameId, (g) => autoSolveGame(g, Date.now()));
        }}
        onHome={() => navigate({ name: "home" })}
      />
    </main>
  );
}
