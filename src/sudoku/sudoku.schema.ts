import { LEVELS } from "@/sudoku/sudoku.constants";
import type { Level } from "@/sudoku/sudoku.types";

/**
 * Whether an untrusted value is one of the known levels (`LEVELS`). Use it at every boundary where
 * a level arrives as plain data: storage, import files, worker messages, form controls.
 *
 * @example
 * if (isLevel(value)) setSetting("dailyLevel", value);
 */
export function isLevel(value: unknown): value is Level {
  return LEVELS.includes(value as Level);
}
