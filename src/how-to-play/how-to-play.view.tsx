import {
  HIDDEN_SINGLE_CELL,
  HIDDEN_SINGLE_EXAMPLE,
  RULES_EXAMPLE,
  TIPS,
} from "@/how-to-play/constants/how-to-play.constants";
import { exampleBoard } from "@/how-to-play/utils/how-to-play.utils";
import { useNavigate } from "@/shared/hooks/use-navigate.hook";
import type { Route } from "@/shared/types/navigation.types";
import { Screen, SudokuBoard, Text, Title } from "@/ui/index";
import "@/how-to-play/how-to-play.view.css";

/** Props accepted by {@link HowToPlayView}. */
export interface HowToPlayViewProps {
  /** Where "Back" goes, e.g. the game it was opened from (which is left unchanged). */
  returnTo: Route;
}

const rules = exampleBoard(RULES_EXAMPLE);
const hiddenSingle = exampleBoard(HIDDEN_SINGLE_EXAMPLE);

/** Static guide: the rules, how to use the app, and solving tips with small example boards. */
export function HowToPlayView({ returnTo }: HowToPlayViewProps) {
  const navigate = useNavigate();

  return (
    <Screen title="How to play" onBack={() => navigate(returnTo)}>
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
          <dt className="eink-how-to-play__term">Number first</dt>
          <dd className="eink-how-to-play__definition">
            Tap a number below the board to select it, then tap cells to fill them. Tap a cell with
            that number again to clear it, or the number again to deselect it.
          </dd>
          <dt className="eink-how-to-play__term">Cell first</dt>
          <dd className="eink-how-to-play__definition">
            With no number selected, tap a cell and choose its number.
          </dd>
          <dt className="eink-how-to-play__term">Notes</dt>
          <dd className="eink-how-to-play__definition">
            With Notes on, both ways add or remove small pencil marks instead.
          </dd>
          <dt className="eink-how-to-play__term">Undo and Erase</dt>
          <dd className="eink-how-to-play__definition">
            Undo reverts your last move, as often as you like, and Redo brings it back. Erase clears
            the selected cell.
          </dd>
          <dt className="eink-how-to-play__term">Hints</dt>
          <dd className="eink-how-to-play__definition">
            A hint reveals the next cell you could deduce, underlined and locked, and the header
            names the technique that finds it. You have 3 per game.
          </dd>
          <dt className="eink-how-to-play__term">Show errors</dt>
          <dd className="eink-how-to-play__definition">
            In Settings, turn on Show errors to invert wrong numbers, or Show conflicts to strike
            through numbers that repeat in a row, column or box.
          </dd>
          <dt className="eink-how-to-play__term">Menu</dt>
          <dd className="eink-how-to-play__definition">
            Fill in all notes writes every possible pencil mark at once. Restart puzzle starts over;
            time, mistakes and hints used stay.
          </dd>
          <dt className="eink-how-to-play__term">The Daily</dt>
          <dd className="eink-how-to-play__definition">
            One puzzle per day, at the Daily level set in Settings on this device. Devices with the
            same level get the same puzzle. It can be completed once a day.
          </dd>
        </dl>
      </section>

      <section className="eink-how-to-play__section" aria-labelledby="eink-how-tips">
        <Title size="2" id="eink-how-tips">
          Tips and techniques
        </Title>
        <dl className="eink-how-to-play__list">
          {TIPS.map((tip) => (
            <div key={tip.title}>
              <dt className="eink-how-to-play__term">{tip.title}</dt>
              <dd className="eink-how-to-play__definition">{tip.text}</dd>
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
    </Screen>
  );
}
