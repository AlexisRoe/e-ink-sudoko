import { useState } from "react";
import { LEVEL_LABELS, LEVELS } from "@/sudoku/sudoku.constants";
import type { Level } from "@/sudoku/sudoku.types";
import { Button, Modal, Text } from "@/ui/index";
import "@/game/game-menu.component.css";

/** Props accepted by {@link GameMenu}. */
export interface GameMenuProps {
  open: boolean;
  /** Whether the current game can still be abandoned or solved (it is in progress). */
  canAbandon: boolean;
  /** Whether starting a new game abandons an unfinished game, which needs saying. */
  newGameAbandons: boolean;
  onClose: () => void;
  onSettings: () => void;
  onHowToPlay: () => void;
  onNewGame: (level: Level) => void;
  onAbandon: () => void;
  /** Solves the game automatically ("Solve puzzle", after confirmation). */
  onSolve: () => void;
  onHome: () => void;
}

type MenuPage = "main" | "new-game" | "abandon" | "solve";

/**
 * The game menu: Settings, How to play, New game, Solve puzzle, Abandon game and Home. New game asks
 * for the level (and says when the current game would be abandoned); Solve puzzle and Abandon game
 * ask for confirmation.
 */
export function GameMenu({
  open,
  canAbandon,
  newGameAbandons,
  onClose,
  onSettings,
  onHowToPlay,
  onNewGame,
  onAbandon,
  onSolve,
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
          <>
            <Button.Outlined size="xl" fullWidth onClick={onSettings}>
              Settings
            </Button.Outlined>
            <Button.Outlined size="xl" fullWidth onClick={onHowToPlay}>
              How to play
            </Button.Outlined>
            <Button.Outlined size="xl" fullWidth onClick={() => setPage("new-game")}>
              New game
            </Button.Outlined>
            {canAbandon && (
              <>
                <Button.Outlined size="xl" fullWidth onClick={() => setPage("solve")}>
                  Solve puzzle
                </Button.Outlined>
                <Button.Outlined size="xl" fullWidth onClick={() => setPage("abandon")}>
                  Abandon game
                </Button.Outlined>
              </>
            )}
            <Button.Outlined size="xl" fullWidth onClick={onHome}>
              Home
            </Button.Outlined>
          </>
        )}
        {page === "new-game" && (
          <>
            {newGameAbandons && <Text>Starting a new game abandons your unfinished game.</Text>}
            {LEVELS.map((level) => (
              <Button.Outlined key={level} size="xl" fullWidth onClick={() => onNewGame(level)}>
                {LEVEL_LABELS[level]}
              </Button.Outlined>
            ))}
            <Button.Naked size="xl" onClick={() => setPage("main")}>
              Back
            </Button.Naked>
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
