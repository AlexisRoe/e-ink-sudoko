import { GameResult } from "@/game/components/game-result/game-result.component";
import { ALL_LEVELS, HEATMAP_LEGEND, WEEKDAY_LABELS } from "@/history/constants/history.constants";
import { useHistory } from "@/history/hooks/use-history.hook";
import { formatDuration } from "@/shared/utils/date.utils";
import { HISTOGRAM_DAYS } from "@/stats/constants/stats.constants";
import { LEVEL_LABELS, LEVELS } from "@/sudoku/constants/sudoku.constants";
import { Button, Heatmap, Screen, Segmented, Space, Text, Title } from "@/ui/index";
import "@/history/history.view.css";

/**
 * The history screen: every game ever started, newest first, filterable by level, with completed
 * count, best and average time per level (completed games only), and a heatmap of the games
 * started per day over the last `HISTOGRAM_DAYS` days. In-progress games can be continued.
 */
export function HistoryView() {
  const history = useHistory();
  const { playedInPeriod } = history;

  return (
    <Screen title="History" onBack={history.goHome}>
      <Segmented
        fullWidth
        value={history.filter}
        onChange={history.setFilter}
        aria-label="Filter by level"
      >
        <Segmented.Item id={ALL_LEVELS}>All</Segmented.Item>
        {LEVELS.map((level) => (
          <Segmented.Item key={level} id={level}>
            {LEVEL_LABELS[level]}
          </Segmented.Item>
        ))}
      </Segmented>

      <table className="eink-history__stats" aria-label="Statistics per level">
        <thead>
          <tr>
            <th scope="col" className="eink-history__stats-cell">
              Level
            </th>
            <th scope="col" className="eink-history__stats-cell">
              Completed
            </th>
            <th scope="col" className="eink-history__stats-cell">
              Rate
            </th>
            <th scope="col" className="eink-history__stats-cell">
              Best
            </th>
            <th scope="col" className="eink-history__stats-cell">
              Average
            </th>
          </tr>
        </thead>
        <tbody>
          {history.levelRows.map(({ level, stats }) => {
            return (
              <tr key={level}>
                <th scope="row" className="eink-history__stats-cell">
                  {LEVEL_LABELS[level]}
                </th>
                <td className="eink-history__stats-cell">{stats.completed}</td>
                <td className="eink-history__stats-cell">
                  {stats.completionPercent === null ? "–" : `${stats.completionPercent}%`}
                </td>
                <td className="eink-history__stats-cell">
                  {stats.bestMs === null ? "–" : formatDuration(stats.bestMs)}
                </td>
                <td className="eink-history__stats-cell">
                  {stats.averageMs === null ? "–" : formatDuration(stats.averageMs)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <section className="eink-history__heatmap" aria-labelledby="eink-history-per-day">
        <Title size="3" id="eink-history-per-day">
          {`Games started per day, last ${HISTOGRAM_DAYS} days`}
        </Title>
        <Text>
          {`${playedInPeriod} ${playedInPeriod === 1 ? "game" : "games"} in the last ${HISTOGRAM_DAYS} days, most on one day: ${history.mostOnOneDay}.`}
        </Text>
        <Space size="16" />
        <Heatmap
          columns={history.heatmapColumns}
          rowLabels={WEEKDAY_LABELS}
          legend={HEATMAP_LEGEND}
        />
      </section>

      {history.games.length === 0 ? (
        <Text>No games yet.</Text>
      ) : (
        <ol className="eink-history__list" aria-label="Games">
          {history.games.map((game) => (
            <li key={game.id} className="eink-history__item">
              <GameResult game={game} dateOf="createdAt" showMistakes />
              {game.status === "in_progress" && (
                <Button.Outlined
                  size="xl"
                  onClick={() => history.openGame(game.id)}
                  aria-label={`Continue ${LEVEL_LABELS[game.level]}${game.isDaily ? " Daily" : ""} game`}
                >
                  Continue
                </Button.Outlined>
              )}
            </li>
          ))}
        </ol>
      )}
    </Screen>
  );
}
