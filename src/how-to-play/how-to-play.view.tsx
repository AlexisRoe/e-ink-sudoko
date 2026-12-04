import {
  HIDDEN_SINGLE_CELL,
  HIDDEN_SINGLE_EXAMPLE,
  RULES_EXAMPLE,
  TIPS,
} from "@/how-to-play/how-to-play.constants";
import { useNavigation } from "@/shared/navigation/navigation.store";
import type { Route } from "@/shared/navigation/navigation.types";
import { Button, SudokuBoard, Text, Title } from "@/ui/index";
import "@/how-to-play/how-to-play.view.css";

/** Props accepted by {@link HowToPlayView}. */
export interface HowToPlayViewProps {
  /** Where "Back" goes, e.g. the game it was opened from (which is left unchanged). */
  returnTo: Route;
}

function boardOf(text: string) {
  const values = Array.from(text, Number);
  const givens = new Set(values.flatMap((value, cell) => (value ? [cell] : [])));

  return { values, givens };
}

const rules = boardOf(RULES_EXAMPLE);
const hiddenSingle = boardOf(HIDDEN_SINGLE_EXAMPLE);

/** Static guide: the rules, how to use the app, and solving tips with small example boards. */
export function HowToPlayView({ returnTo }: HowToPlayViewProps) {
  const navigate = useNavigation((state) => state.navigate);

  return (
    <main className="eink-how-to-play">
      <header className="eink-how-to-play__header">
        <Button.Naked size="xl" iconLeft="arrow-left" onClick={() => navigate(returnTo)}>
          Back
        </Button.Naked>
        <Title size="1">How to play</Title>
      </header>

      <section className="eink-how-to-play__section" aria-labelledby="eink-how-rules">
        <Title size="2" id="eink-how-rules">
          The rules
        </Title>
        <Text>
          Fill the grid so that every row, every column and every 3×3 box contains the numbers 1–9
          exactly once. Given numbers (bold) cannot be changed. Every puzzle has exactly one
          solution.
        </Text>
        <div className="eink-how-to-play__example">
          <SudokuBoard label="Example puzzle" values={rules.values} givens={rules.givens} />
        </div>
      </section>

      <section className="eink-how-to-play__section" aria-labelledby="eink-how-app">
        <Title size="2" id="eink-how-app">
          Using the app
        </Title>
        <dl className="eink-how-to-play__list">
          <dt>Number first</dt>
          <dd>
            Tap a number below the board to select it, then tap cells to fill them. Tap a cell with
            that number again to clear it, or the number again to deselect it.
          </dd>
          <dt>Cell first</dt>
          <dd>With no number selected, tap a cell and choose its number.</dd>
          <dt>Notes</dt>
          <dd>With Notes on, both ways add or remove small pencil marks instead.</dd>
          <dt>Undo and Erase</dt>
          <dd>
            Undo reverts your last move, as often as you like. Erase clears the selected cell.
          </dd>
          <dt>Hints</dt>
          <dd>
            A hint reveals the next cell you could deduce, underlined and locked. You have 3 per
            game.
          </dd>
          <dt>Show errors</dt>
          <dd>In Settings, turn on Show errors to invert wrong numbers.</dd>
          <dt>The Daily</dt>
          <dd>One Medium puzzle per day, the same for everyone. It can be completed once a day.</dd>
        </dl>
      </section>

      <section className="eink-how-to-play__section" aria-labelledby="eink-how-tips">
        <Title size="2" id="eink-how-tips">
          Tips and techniques
        </Title>
        <dl className="eink-how-to-play__list">
          {TIPS.map((tip) => (
            <div key={tip.title}>
              <dt>{tip.title}</dt>
              <dd>{tip.text}</dd>
            </div>
          ))}
        </dl>
        <Text>
          Hidden single: in the top-left box, the 5s in rows 2 and 3 and in columns 1 and 2 leave
          only the framed cell for a 5.
        </Text>
        <div className="eink-how-to-play__example">
          <SudokuBoard
            label="Hidden single example"
            values={hiddenSingle.values}
            givens={hiddenSingle.givens}
            selectedCell={HIDDEN_SINGLE_CELL}
          />
        </div>
      </section>
    </main>
  );
}
