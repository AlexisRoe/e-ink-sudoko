import type { CheckResult, GameStatus, MoveType } from "@/game/types/game.types";

/** Every game status, for validation. */
export const GAME_STATUSES = [
  "in_progress",
  "completed",
  "abandoned",
  "auto_solved",
] as const satisfies readonly GameStatus[];

/** Every move type, for validation. */
export const MOVE_TYPES = [
  "place",
  "clear",
  "erase",
  "note",
  "hint",
] as const satisfies readonly MoveType[];

/** Upper bound of a game's undo history accepted from storage or import (guards against bloat). */
export const MAX_MOVES = 20_000;

/** Upper bound of a game's play time accepted from storage or import (1000 hours). */
export const MAX_ELAPSED_MS = 1000 * 60 * 60 * 1000;

/** Name of the games collection in IndexedDB. */
export const GAMES_STORAGE_NAME = "games";

/** How many finished games the home screen lists under "Last results". */
export const RECENT_RESULTS_COUNT = 5;

/** How a game's status is named in lists. */
export const STATUS_LABELS: Readonly<Record<GameStatus, string>> = {
  in_progress: "In progress",
  completed: "Completed",
  abandoned: "Abandoned",
  auto_solved: "Solved automatically",
};

/** Header text after a hint that no known technique explains (the solution value was revealed). */
export const REVEALED_HINT_LABEL = "Hint: revealed";

/** Title of the finish panel once the player solved the puzzle. */
export const FINISH_TITLE = "Well done!";

/** Congratulation line of the finish panel under its title. */
export const FINISH_MESSAGE = "You solved the puzzle.";

/** Added to the congratulation when the game is the fastest of its level. */
export const NEW_BEST_TIME_LABEL = "New best time";

/** Shown under the board while every cell is filled but the board is not the solution. */
export const BOARD_FULL_UNSOLVED_MESSAGE = "The board is full but not solved yet.";

/** Title of the "Check board" menu action and of the modal with its result. */
export const CHECK_BOARD_TITLE = "Check board";

/** What "Check board" says for each result; it never says where a wrong number is. */
export const CHECK_BOARD_MESSAGES: Readonly<Record<CheckResult, string>> = {
  good: "Looks good so far.",
  bad: "Something is not right yet.",
};
