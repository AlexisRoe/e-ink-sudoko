import { GameResult } from "@/game/components/game-result/game-result.component";
import { useHome } from "@/home/hooks/use-home.hook";
import { LEVEL_LABELS, LEVELS } from "@/sudoku/constants/sudoku.constants";
import { Button, Modal, Text, Title } from "@/ui/index";
import "@/home/home.view.css";

/**
 * The home screen: Continue, New game by level, today's Daily, streaks, the last 5 results and
 * navigation to History, Settings and How to play.
 */
export function HomeView() {
  const home = useHome();
  const { continueGame, daily, streaks } = home;

  return (
    <main className="eink-home">
      <header className="eink-home__header">
        <Text as="span" className="eink-home__date">
          {home.dateLabel}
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
        <div>
          <span className="eink-home__stat-value">{home.dailyStreak}</span>
          <span className="eink-home__stat-label">Daily streak</span>
        </div>
      </section>

      {continueGame && (
        <section className="eink-home__card" aria-label="Continue">
          <div>
            <Text as="span" className="eink-home__label">
              Continue
            </Text>
            <Text>{continueGame.text}</Text>
          </div>
          <Button size="xl" onClick={continueGame.open}>
            Continue
          </Button>
        </section>
      )}

      <section className="eink-home__card" aria-label="The Daily">
        <div>
          <Text as="span" className="eink-home__label">
            The Daily
          </Text>
          <Text>{daily.text}</Text>
          {daily.failed && <Text>Today's puzzle could not be prepared. Please try again.</Text>}
        </div>
        <Button.Outlined size="xl" onClick={daily.play} disabled={daily.disabled} mono>
          {daily.buttonLabel}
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
              onClick={() => home.chooseLevel(level)}
              disabled={home.preparing}
              mono
            >
              {LEVEL_LABELS[level]}
            </Button.Outlined>
          ))}
        </div>
        {home.preparing && <Text>Preparing a new puzzle…</Text>}
        {home.failed && <Text>A new puzzle could not be prepared. Please try again.</Text>}
      </section>

      <section className="eink-home__section" aria-labelledby="eink-home-results">
        <Title size="3" id="eink-home-results">
          Last results
        </Title>
        {home.results.length === 0 ? (
          <Text>No finished games yet.</Text>
        ) : (
          <ol className="eink-home__results">
            {home.results.map((game) => (
              <li key={game.id}>
                <GameResult game={game} dateOf="finishedAt" />
              </li>
            ))}
          </ol>
        )}
      </section>

      <nav className="eink-home__nav" aria-label="More">
        <Button.Outlined size="xl" fullWidth onClick={home.openHistory}>
          History
        </Button.Outlined>
        <Button.Outlined size="xl" fullWidth onClick={home.openSettings}>
          Settings
        </Button.Outlined>
        <Button.Outlined size="xl" fullWidth onClick={home.openHowToPlay}>
          How to play
        </Button.Outlined>
      </nav>

      <Modal
        open={home.confirmLevel !== null}
        size="sm"
        overlay="transparent"
        title="Start a new game?"
        aria-label="Start a new game?"
        onClosed={home.cancelNewGame}
        onAccept={home.confirmNewGame}
      >
        <Text>Your unfinished game will be marked abandoned.</Text>
        <Modal.CloseButton className="eink-home__dialog-button">Cancel</Modal.CloseButton>
        <Modal.ActionButton className="eink-home__dialog-button">Start new game</Modal.ActionButton>
      </Modal>
    </main>
  );
}
