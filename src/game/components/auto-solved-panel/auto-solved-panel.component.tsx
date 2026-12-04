import { Button, Text, Title } from "@/ui/index";
import "@/game/components/auto-solved-panel/auto-solved-panel.component.css";

/** Props accepted by {@link AutoSolvedPanel}. */
export interface AutoSolvedPanelProps {
  /** Whether a new game is being prepared. */
  preparing: boolean;
  /** Starts a new game of the same level. */
  onNewGame: () => void;
  /** Returns to the home screen. */
  onHome: () => void;
}

/**
 * Shown in place of the controls after "Solve puzzle": says the game was solved automatically and
 * how to read the board (inverted cells are the numbers the puzzle started with), with New game
 * (same level) and Home. The board stays visible for inspection.
 */
export function AutoSolvedPanel({ preparing, onNewGame, onHome }: AutoSolvedPanelProps) {
  return (
    <section className="eink-auto-solved-panel" aria-labelledby="eink-auto-solved-panel-title">
      <Title size="2" id="eink-auto-solved-panel-title">
        Solved automatically
      </Title>
      <Text>Inverted cells are the numbers the puzzle started with.</Text>
      {preparing && <Text>Preparing a new puzzle…</Text>}
      <div className="eink-auto-solved-panel__actions">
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
