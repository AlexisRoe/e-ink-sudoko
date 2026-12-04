/**
 * A screen of the app. Settings and How to play remember where they were opened from, so going
 * back returns there (e.g. to the unchanged game).
 */
export type Route =
  | { name: "home" }
  | { name: "game"; gameId: string }
  | { name: "history" }
  | { name: "settings"; returnTo: Route }
  | { name: "how-to-play"; returnTo: Route };
