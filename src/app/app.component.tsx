import { useEffect } from "react";
import type { AppServices } from "@/app/app.types";
import { GameView } from "@/game/game.view";
import { GameStoreContext } from "@/game/game-store.context";
import { HistoryView } from "@/history/history.view";
import { HomeView } from "@/home/home.view";
import { HowToPlayView } from "@/how-to-play/how-to-play.view";
import { SettingsView } from "@/settings/settings.view";
import { SettingsStoreContext } from "@/settings/settings-store.context";
import { useNavigation } from "@/shared/navigation/navigation.store";
import type { Route } from "@/shared/navigation/navigation.types";
import { useStorageStatus } from "@/shared/storage/storage-status.store";
import { PuzzleSourceContext } from "@/sudoku/puzzle-source.context";
import { useStockRefill } from "@/sudoku/use-stock-refill.hook";
import { Button, EinkProvider, Text } from "@/ui/index";
import "@/app/app.component.css";

/** Props accepted by {@link App}. */
export interface AppProps {
  /** Loaded services (stores already rehydrated). */
  services: AppServices;
}

function Screen({ route }: { route: Route }) {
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
