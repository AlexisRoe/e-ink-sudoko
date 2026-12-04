import { useEffect } from "react";
import type { AppServices } from "@/app/types/app.types";
import { GameView } from "@/game/game.view";
import { GameStoreContext } from "@/game/store/game-store.context";
import { HistoryView } from "@/history/history.view";
import { HomeView } from "@/home/home.view";
import { HowToPlayView } from "@/how-to-play/how-to-play.view";
import { SettingsView } from "@/settings/settings.view";
import { SettingsStoreContext } from "@/settings/store/settings-store.context";
import { useNavigation } from "@/shared/store/navigation.store";
import { useStorageStatus } from "@/shared/store/storage-status.store";
import type { Route } from "@/shared/types/navigation.types";
import { useStockRefill } from "@/sudoku/hooks/use-stock-refill.hook";
import { PuzzleSourceContext } from "@/sudoku/store/puzzle-source.context";
import { Button, EinkProvider, Text } from "@/ui/index";
import "@/app/app.component.css";

/** Props accepted by {@link App}. */
export interface AppProps {
  /** Loaded services (stores already rehydrated). */
  services: AppServices;
}

/** Props accepted by {@link Screen}. */
interface ScreenProps {
  /** The screen to show. */
  route: Route;
}

/** Shows the screen of a route; a game screen restarts its state when another game is opened. */
function Screen({ route }: ScreenProps) {
  switch (route.name) {
    case "home":
      return <HomeView />;
    case "game":
      return <GameView key={route.gameId} gameId={route.gameId} />;
    case "history":
      return <HistoryView />;
    case "settings":
      return <SettingsView returnTo={route.returnTo} />;
    case "how-to-play":
      return <HowToPlayView returnTo={route.returnTo} />;
  }
}

function SaveFailureBanner() {
  const saveFailed = useStorageStatus((state) => state.saveFailed);
  const dismiss = useStorageStatus((state) => state.dismiss);

  if (!saveFailed) return null;

  return (
    <div className="eink-app__banner" role="alert">
      <Text>Progress could not be saved on this device. Free some storage space.</Text>
      <Button.Outlined size="xl" onClick={dismiss}>
        OK
      </Button.Outlined>
    </div>
  );
}

function StockRefill() {
  const refill = useStockRefill();

  useEffect(() => {
    void refill();
  }, [refill]);

  return null;
}

/**
 * The app: provides the stores and the puzzle source, keeps the puzzle stock filled in the
 * background, and shows the current screen.
 *
 * @example
 * const services = createAppServices();
 * await loadAppServices(services);
 * createRoot(element).render(<App services={services} />);
 */
export function App({ services }: AppProps) {
  const route = useNavigation((state) => state.route);

  return (
    <EinkProvider>
      <SettingsStoreContext value={services.settings}>
        <GameStoreContext value={services.games}>
          <PuzzleSourceContext value={services.puzzles}>
            <StockRefill />
            <div className="eink-app">
              <SaveFailureBanner />
              <Screen route={route} />
            </div>
          </PuzzleSourceContext>
        </GameStoreContext>
      </SettingsStoreContext>
    </EinkProvider>
  );
}
