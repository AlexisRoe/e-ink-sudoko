import { create } from "zustand";
import type { Route } from "@/shared/types/navigation.types";

/** The current screen and how to change it. Not persisted: every launch starts at home. */
export interface NavigationState {
  /** The screen shown now. */
  route: Route;
  /** Shows another screen. */
  navigate: (route: Route) => void;
}

/** Initial route of every launch. */
export const HOME_ROUTE: Route = { name: "home" };

/**
 * App-wide navigation state (a tiny router: the app has five screens and no URLs to share).
 *
 * @example
 * const navigate = useNavigation((state) => state.navigate);
 * navigate({ name: "game", gameId });
 */
export const useNavigation = create<NavigationState>()((set) => ({
  route: HOME_ROUTE,
  navigate: (route) => set({ route }),
}));
