/**
 * A screen of the app. Settings and How to play remember where they were opened from, so going
 * back returns there (e.g. to the unchanged game).
 */
export type Route =
  | {
      /** The home screen. */
      name: "home";
    }
  | {
      /** The game screen. */
      name: "game";
      /** Id of the game to show. */
      gameId: string;
    }
  | {
      /** The history of all games. */
      name: "history";
    }
  | {
      /** The settings screen. */
      name: "settings";
      /** The screen Back returns to. */
      returnTo: Route;
    }
  | {
      /** The How to play guide. */
      name: "how-to-play";
      /** The screen Back returns to. */
      returnTo: Route;
    };
