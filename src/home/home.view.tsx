import { useState } from "react";
import { useDaily } from "@/daily/use-daily.hook";
import { placedCount } from "@/game/game.service";
import { latestUnfinishedGame, recentResults } from "@/game/game-list.utils";
import { GameResult } from "@/game/game-result.component";
import { useGameStore } from "@/game/game-store.context";
import { useStartGame } from "@/game/use-start-game.hook";
import { useNavigation } from "@/shared/navigation/navigation.store";
import { computeStreaks } from "@/stats/stats.service";
import { CELL_COUNT, LEVEL_LABELS, LEVELS } from "@/sudoku/sudoku.constants";
import type { Level } from "@/sudoku/sudoku.types";
import { Button, Modal, Text, Title } from "@/ui/index";
import "@/home/home.view.css";

const DAILY_TEXT = {
  not_started: "Not started",
  in_progress: "In progress",
  completed: "Completed",
  solved: "Solved automatically",
} as const;

/**
 * The home screen: Continue, New game by level, today's Daily, streaks, the last 5 results and
 * navigation to History, Settings and How to play.
 */
export function HomeView() {
  const games = useGameStore((state) => state.games);
  const navigate = useNavigation((state) => state.navigate);
  const { needsConfirmation, startGame, preparing, failed } = useStartGame();
  const daily = useDaily();
  const [confirmLevel, setConfirmLevel] = useState<Level | null>(null);

  const now = new Date();
  const unfinished = latestUnfinishedGame(games);
  const streaks = computeStreaks(Object.values(games), now);
  const results = recentResults(games);
  const dailyDone = daily.status === "completed" || daily.status === "solved";

  const chooseLevel = (level: Level) => {
    if (needsConfirmation) setConfirmLevel(level);
    else void startGame(level);
  };

  return (
    <main className="eink-home">
      <header className="eink-home__header">
        <Text as="span" className="eink-home__date">
          {now.toLocaleDateString("en-GB", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric",
          })}
        </Text>
        <Title size="1">Sudoblo</Title>
      </header>

      <section className="eink-home__stats" aria-label="Streaks">
        <div>
          <span className="eink-home__stat-value">{streaks.current}</span>
          <span className="eink-home__stat-label">Day streak</span>
        </div>
        <div>
          <span className="eink-home__stat-value">{streaks.best}</span>
          <span className="eink-home__stat-label">Best streak</span>
        </div>
      </section>

      {unfinished && (
        <section className="eink-home__card" aria-label="Continue">
          <div>
            <Text as="span" className="eink-home__label">
              Continue
            </Text>
            <Text>
              {unfinished.isDaily ? "Daily · " : ""}
              {`${LEVEL_LABELS[unfinished.level]} · ${placedCount(unfinished)}/${CELL_COUNT}`}
            </Text>
          </div>
          <Button size="xl" onClick={() => navigate({ name: "game", gameId: unfinished.id })}>
            Continue
          </Button>
        </section>
      )}

      <section className="eink-home__card" aria-label="The Daily">
        <div>
          <Text as="span" className="eink-home__label">
            The Daily
          </Text>
          <Text>{`${LEVEL_LABELS[daily.level]} · ${DAILY_TEXT[daily.status]}`}</Text>
          {daily.failed && <Text>Today's puzzle could not be prepared. Please try again.</Text>}
        </div>
        <Button.Outlined
          size="xl"
          onClick={() => void daily.playDaily()}
          disabled={dailyDone || daily.preparing}
          mono
        >
          {dailyDone ? "Done" : daily.status === "in_progress" ? "Continue" : "Play"}
        </Button.Outlined>
      </section>

      <section className="eink-home__section" aria-labelledby="eink-home-new-game">
        <Title size="3" id="eink-home-new-game">
          New game
        </Title>
        <div className="eink-home__levels">
          {LEVELS.map((level) => (
            <Button.Outlined
              key={level}
              size="xl"
              fullWidth
              onClick={() => chooseLevel(level)}
              disabled={preparing}
              mono
            >
              {LEVEL_LABELS[level]}
            </Button.Outlined>
          ))}
        </div>
        {preparing && <Text>Preparing a new puzzle…</Text>}
        {failed && <Text>A new puzzle could not be prepared. Please try again.</Text>}
      </section>

      <section className="eink-home__section" aria-labelledby="eink-home-results">
        <Title size="3" id="eink-home-results">
          Last results
        </Title>
        {results.length === 0 ? (
          <Text>No finished games yet.</Text>
        ) : (
          <ol className="eink-home__results">
            {results.map((game) => (
              <li key={game.id}>
                <GameResult game={game} dateOf="finishedAt" />
              </li>
            ))}
          </ol>
        )}
      </section>

      <nav className="eink-home__nav" aria-label="More">
        <Button.Outlined size="xl" fullWidth onClick={() => navigate({ name: "history" })}>
          History
        </Button.Outlined>
        <Button.Outlined
          size="xl"
          fullWidth
          onClick={() => navigate({ name: "settings", returnTo: { name: "home" } })}
        >
          Settings
        </Button.Outlined>
        <Button.Outlined
          size="xl"
          fullWidth
          onClick={() => navigate({ name: "how-to-play", returnTo: { name: "home" } })}
        >
          How to play
        </Button.Outlined>
      </nav>

      <Modal
        open={confirmLevel !== null}
        size="sm"
        overlay="transparent"
        title="Start a new game?"
        aria-label="Start a new game?"
        onClosed={() => setConfirmLevel(null)}
        onAccept={() => {
          const level = confirmLevel;
          setConfirmLevel(null);
          if (level) void startGame(level);
        }}
      >
        <Text>Your unfinished game will be marked abandoned.</Text>
        <Modal.CloseButton className="eink-home__dialog-button">Cancel</Modal.CloseButton>
        <Modal.ActionButton className="eink-home__dialog-button">Start new game</Modal.ActionButton>
      </Modal>
    </main>
  );
}
