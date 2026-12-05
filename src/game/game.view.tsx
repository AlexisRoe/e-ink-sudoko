import { AutoSolvedPanel } from "@/game/components/auto-solved-panel/auto-solved-panel.component";
import { CheckBoardModal } from "@/game/components/check-board-modal/check-board-modal.component";
import { FinishPanel } from "@/game/components/finish-panel/finish-panel.component";
import { GameMenu } from "@/game/components/game-menu/game-menu.component";
import { NumberModal } from "@/game/components/number-modal/number-modal.component";
import { BOARD_FULL_UNSOLVED_MESSAGE } from "@/game/constants/game.constants";
import { useGameScreen } from "@/game/hooks/use-game-screen.hook";
import { Button, NumberPad, SudokuBoard, Text } from "@/ui/index";
import "@/game/game.view.css";

/** Props accepted by {@link GameView}. */
export interface GameViewProps {
  /** Id of the game to show; an unknown id shows a message with a way home. */
  gameId: string;
}

/**
 * The game screen (portrait, top to bottom): header with level (or "Notes mode" while notes mode is
 * on, together with a dashed board border) and menu, the board, the number row and the tool row
 * (Undo, Redo, Erase, Notes, Hint; Notes and Hint only when enabled in the settings). There is no visible
 * timer. A full board with a wrong number says so above the number row. Once solved, the controls are replaced by the finish panel; after "Solve puzzle" the board
 * stays for inspection with the starting numbers inverted, and the controls are replaced by the
 * auto-solved panel.
 */
export function GameView({ gameId }: GameViewProps) {
  const screen = useGameScreen(gameId);
  const { play: view } = screen;
  const { game } = view;

  if (!game) {
    return (
      <main className="eink-game">
        <Text>This game no longer exists.</Text>
        <Button size="xl" onClick={screen.goHome}>
          Home
        </Button>
      </main>
    );
  }

  const { autoSolved, completed, playable, preparing } = screen;

  return (
    <main className="eink-game">
      <header className="eink-game__header">
        <Text as="span" className="eink-game__level">
          {screen.title}
        </Text>
        <Button.Outlined size="xl" onClick={screen.openMenu}>
          Menu
        </Button.Outlined>
      </header>

      <div className="eink-game__board-area">
        <SudokuBoard
          label="Puzzle"
          values={view.values}
          givens={view.givens}
          notes={view.visibleNotes}
          hinted={view.hinted}
          errors={view.errors}
          conflicts={view.conflicts}
          inverted={autoSolved ? view.givens : undefined}
          selectedCell={view.selectedCell}
          highlightDigit={view.highlightDigit}
          notesMode={view.notesMode}
          onCellPress={view.pressCell}
          onCellSelect={view.selectCell}
          onDigitKey={view.typeDigit}
          onEraseKey={view.erase}
        />
      </div>

      {screen.failed && <Text>A new puzzle could not be prepared. Please try again.</Text>}

      {autoSolved ? (
        <AutoSolvedPanel
          preparing={preparing}
          onNewGame={screen.playAgain}
          onHome={screen.goHome}
        />
      ) : completed ? (
        <FinishPanel
          game={game}
          newBest={screen.newBest}
          preparing={preparing}
          onNewGame={screen.playAgain}
          onHome={screen.goHome}
        />
      ) : (
        <>
          {screen.boardFullUnsolved && <Text role="status">{BOARD_FULL_UNSOLVED_MESSAGE}</Text>}
          <NumberPad
            label="Numbers"
            remaining={view.remaining}
            selectedDigit={view.selectedDigit}
            onDigitPress={view.pressDigit}
            disabled={!playable}
          />
          <div className="eink-game__tools">
            <Button.Outlined
              className="eink-game__tool"
              size="xl"
              fullWidth
              onClick={view.undo}
              disabled={!playable}
              mono
            >
              Undo
            </Button.Outlined>
            <Button.Outlined
              className="eink-game__tool"
              size="xl"
              fullWidth
              onClick={view.redo}
              disabled={!view.canRedo}
              mono
            >
              Redo
            </Button.Outlined>
            <Button.Outlined
              className="eink-game__tool"
              size="xl"
              fullWidth
              onClick={view.erase}
              disabled={!playable}
              mono
            >
              Erase
            </Button.Outlined>
            {view.settings.notes &&
              (view.notesMode ? (
                <Button
                  className="eink-game__tool"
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
                  className="eink-game__tool"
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
                className="eink-game__tool"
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
        remaining={view.remaining}
        onChoose={view.chooseInModal}
        onErase={view.eraseInModal}
        onClose={view.closeModal}
      />
      <CheckBoardModal result={screen.checkResult} onClose={screen.closeCheck} />
      <GameMenu
        open={screen.menuOpen}
        canAbandon={playable}
        canFillNotes={view.canFillNotes}
        newGameAbandons={screen.newGameAbandons}
        onClose={screen.closeMenu}
        onSettings={screen.openSettings}
        onHowToPlay={screen.openHowToPlay}
        onNewGame={screen.newGame}
        onAbandon={screen.abandon}
        onSolve={screen.solve}
        onRestart={screen.restart}
        onCheckBoard={screen.checkBoard}
        onFillNotes={screen.fillNotes}
        onHome={screen.goHome}
      />
    </main>
  );
}
