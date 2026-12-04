import type { Level } from "@/sudoku/types/sudoku.types";

/**
 * Thrown when the generator could not produce a puzzle of the requested level within its attempt
 * budget. The caller can retry with another seed; nothing was stored.
 */
export class GenerationFailedError extends Error {
  readonly level: Level;

  constructor(level: Level) {
    super(`No ${level} puzzle could be generated.`);
    this.name = "GenerationFailedError";
    this.level = level;
  }
}
