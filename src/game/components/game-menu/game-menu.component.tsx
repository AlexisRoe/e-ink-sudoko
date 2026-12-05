import { useState } from "react";
import { CHECK_BOARD_TITLE } from "@/game/constants/game.constants";
import { LEVEL_LABELS, LEVELS } from "@/sudoku/constants/sudoku.constants";
import type { Level } from "@/sudoku/types/sudoku.types";
import { Button, Modal, Text } from "@/ui/index";
import "@/game/components/game-menu/game-menu.component.css";

/** Props accepted by {@link GameMenu}. */
export interface GameMenuProps {
  /** Whether the menu is shown; it always opens on its main page. */
  open: boolean;
  /** Whether the current game can still be restarted, abandoned, checked or solved (it is in progress). */
  canAbandon: boolean;
  /** Whether "Fill in all notes" is offered (notes are turned on and the game is in progress). */
  canFillNotes: boolean;
  /** Whether starting a new game abandons an unfinished game, which needs saying. */
  newGameAbandons: boolean;
  /** Called when the menu is dismissed without choosing an action. */
  onClose: () => void;
  /** Opens the settings. */
  onSettings: () => void;
  /** Opens How to play. */
  onHowToPlay: () => void;
  /** Starts a new game of the chosen level (after the level page). */
  onNewGame: (level: Level) => void;
  /** Abandons the current game (after confirmation). */
  onAbandon: () => void;
  /** Solves the game automatically ("Solve puzzle", after confirmation). */
  onSolve: () => void;
  /** Starts the puzzle over from its starting numbers ("Restart puzzle", after confirmation). */
  onRestart: () => void;
  /** Checks whether the board looks good so far ("Check board", read-only, so no confirmation). */
  onCheckBoard: () => void;
  /** Fills in every possible pencil mark ("Fill in all notes", undoable, so no confirmation). */
  onFillNotes: () => void;
  /** Returns to the home screen. */
  onHome: () => void;
}

/** The page the menu shows: the main list, the level choice, or a confirmation. */
type MenuPage = "main" | "new-game" | "restart" | "abandon" | "solve";

/**
 * The game menu in two groups split by a small gap: New game, How to play, Restart puzzle and
 * Abandon game, then Settings, Check board, Fill in all notes, Solve puzzle and Home. New game asks
 * for the level (and says when the current game would be abandoned); Restart puzzle, Solve puzzle and Abandon game ask for confirmation.
 */
export function GameMenu({
  open,
  canAbandon,
  canFillNotes,
  newGameAbandons,
  onClose,
  onSettings,
  onHowToPlay,
  onNewGame,
  onAbandon,
  onSolve,
  onRestart,
  onCheckBoard,
  onFillNotes,
  onHome,
}: GameMenuProps) {
  const [page, setPage] = useState<MenuPage>("main");
  const close = () => {
    setPage("main");
    onClose();
  };

  const titles: Record<MenuPage, string> = {
    main: "Menu",
    "new-game": "New game",
    restart: "Restart puzzle?",
    abandon: "Abandon game?",
    solve: "Solve puzzle?",
  };

  return (
    <Modal
      open={open}
      size="sm"
      overlay="transparent"
      title={titles[page]}
      aria-label={titles[page]}
      onClosed={close}
    >
      <Modal.Close aria-label="Close menu" />
      <div className="eink-game-menu__items">
        {page === "main" && (
          <div className="eink-game-menu__groups">
            <div className="eink-game-menu__group">
              <Button.Outlined size="xl" fullWidth onClick={() => setPage("new-game")}>
                New game
              </Button.Outlined>
              <Button.Outlined size="xl" fullWidth onClick={onHowToPlay}>
                How to play
              </Button.Outlined>
              {canAbandon && (
                <>
                  <Button.Outlined size="xl" fullWidth onClick={() => setPage("restart")}>
                    Restart puzzle
                  </Button.Outlined>
                  <Button.Outlined size="xl" fullWidth onClick={() => setPage("abandon")}>
                    Abandon game
                  </Button.Outlined>
                </>
              )}
            </div>
            <div className="eink-game-menu__group">
              <Button.Outlined size="xl" fullWidth onClick={onSettings}>
                Settings
              </Button.Outlined>
              {canAbandon && (
                <Button.Outlined size="xl" fullWidth onClick={onCheckBoard}>
                  {CHECK_BOARD_TITLE}
                </Button.Outlined>
              )}
              {canFillNotes && (
                <Button.Outlined size="xl" fullWidth onClick={onFillNotes}>
                  Fill in all notes
                </Button.Outlined>
              )}
              {canAbandon && (
                <Button.Outlined size="xl" fullWidth onClick={() => setPage("solve")}>
                  Solve puzzle
                </Button.Outlined>
              )}
              <Button.Outlined size="xl" fullWidth onClick={onHome}>
                Home
              </Button.Outlined>
            </div>
          </div>
        )}
        {page === "new-game" && (
          <>
            {newGameAbandons && <Text>Starting a new game abandons your unfinished game.</Text>}
            {LEVELS.map((level) => (
              <Button.Outlined key={level} size="xl" fullWidth onClick={() => onNewGame(level)}>
                {LEVEL_LABELS[level]}
              </Button.Outlined>
            ))}
            <Button.Naked
              className="eink-game-menu__back"
              size="xl"
              onClick={() => setPage("main")}
            >
              Back
            </Button.Naked>
          </>
        )}
        {page === "restart" && (
          <>
            <Text>
              All your numbers, notes and hints are removed. Time, mistakes and hints used stay.
              This cannot be undone.
            </Text>
            <Button size="xl" fullWidth onClick={onRestart}>
              Restart puzzle
            </Button>
            <Button.Outlined size="xl" fullWidth onClick={() => setPage("main")}>
              Keep playing
            </Button.Outlined>
          </>
        )}
        {page === "solve" && (
          <>
            <Text>
              The whole solution is filled in and the game ends as solved automatically. It does not
              count for statistics or streaks.
            </Text>
            <Button size="xl" fullWidth onClick={onSolve}>
              Solve puzzle
            </Button>
            <Button.Outlined size="xl" fullWidth onClick={() => setPage("main")}>
              Keep playing
            </Button.Outlined>
          </>
        )}
        {page === "abandon" && (
          <>
            <Text>The game is marked abandoned and cannot be continued.</Text>
            <Button size="xl" fullWidth onClick={onAbandon}>
              Abandon game
            </Button>
            <Button.Outlined size="xl" fullWidth onClick={() => setPage("main")}>
              Keep playing
            </Button.Outlined>
          </>
        )}
      </div>
    </Modal>
  );
}
