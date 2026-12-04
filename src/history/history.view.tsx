import { useState } from "react";
import { gamesNewestFirst } from "@/game/game-list.utils";
import { GameResult } from "@/game/game-result.component";
import { useGameStore } from "@/game/game-store.context";
import { useNavigation } from "@/shared/navigation/navigation.store";
import { formatDuration } from "@/shared/utils/date.utils";
import { HISTOGRAM_DAYS } from "@/stats/stats.constants";
import { gamesPerDay, levelStats } from "@/stats/stats.service";
import { LEVEL_LABELS, LEVELS } from "@/sudoku/sudoku.constants";
import type { Level } from "@/sudoku/sudoku.types";
import { Button, ColumnChart, Segmented, Text, Title } from "@/ui/index";
import "@/history/history.view.css";

const ALL = "all";

/** Drawing width of the histogram; wide enough for 30 readable columns, scaled to fit the screen. */
const HISTOGRAM_WIDTH = 720;

/**
 * The history screen: every game ever started, newest first, filterable by level, with completed
 * count, best and average time per level (completed games only), and a histogram of the games
 * started per day over the last `HISTOGRAM_DAYS` days. In-progress games can be continued.
 */
export function HistoryView() {
  const games = useGameStore((state) => state.games);
  const navigate = useNavigation((state) => state.navigate);
  const [filter, setFilter] = useState<Level | typeof ALL>(ALL);
  const list = gamesNewestFirst(games, filter === ALL ? null : filter);
  const all = Object.values(games);
  const shownLevels = filter === ALL ? LEVELS : [filter];
  const perDay = gamesPerDay(
    all.filter((game) => filter === ALL || game.level === filter),
    new Date(),
    HISTOGRAM_DAYS,
  );
  const playedInPeriod = perDay.reduce((sum, day) => sum + day.count, 0);

  return (
    <main className="eink-history">
      <header className="eink-history__header">
        <Button.Naked size="xl" iconLeft="arrow-left" onClick={() => navigate({ name: "home" })}>
          Home
        </Button.Naked>
        <Title size="1">History</Title>
      </header>

      <Segmented
        fullWidth
        value={filter}
        onChange={(id) => setFilter(id as Level | typeof ALL)}
        aria-label="Filter by level"
      >
        <Segmented.Item id={ALL}>All</Segmented.Item>
        {LEVELS.map((level) => (
          <Segmented.Item key={level} id={level}>
            {LEVEL_LABELS[level]}
          </Segmented.Item>
        ))}
      </Segmented>

      <table className="eink-history__stats" aria-label="Statistics per level">
        <thead>
          <tr>
            <th scope="col">Level</th>
            <th scope="col">Completed</th>
            <th scope="col">Best</th>
            <th scope="col">Average</th>
          </tr>
        </thead>
        <tbody>
          {shownLevels.map((level) => {
            const stats = levelStats(all, level);
            return (
              <tr key={level}>
                <th scope="row">{LEVEL_LABELS[level]}</th>
                <td>{stats.completed}</td>
                <td>{stats.bestMs === null ? "–" : formatDuration(stats.bestMs)}</td>
                <td>{stats.averageMs === null ? "–" : formatDuration(stats.averageMs)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <section className="eink-history__histogram" aria-label="Games per day">
        <ColumnChart
          title={`Games started per day, last ${HISTOGRAM_DAYS} days`}
          datasets={[{ label: "Games", data: perDay.map((day) => day.count) }]}
          categories={perDay.map((day) => day.dateKey)}
          width={HISTOGRAM_WIDTH}
        />
        <Text>
          {`${playedInPeriod} ${playedInPeriod === 1 ? "game" : "games"} in the last ${HISTOGRAM_DAYS} days, most on one day: ${Math.max(0, ...perDay.map((day) => day.count))}.`}
        </Text>
      </section>

      {list.length === 0 ? (
        <Text>No games yet.</Text>
      ) : (
        <ol className="eink-history__list" aria-label="Games">
          {list.map((game) => (
            <li key={game.id} className="eink-history__item">
              <GameResult game={game} dateOf="createdAt" showMistakes />
              {game.status === "in_progress" && (
                <Button.Outlined
                  size="xl"
                  onClick={() => navigate({ name: "game", gameId: game.id })}
                  aria-label={`Continue ${LEVEL_LABELS[game.level]}${game.isDaily ? " Daily" : ""} game`}
                >
                  Continue
                </Button.Outlined>
              )}
            </li>
          ))}
        </ol>
      )}
    </main>
  );
}
