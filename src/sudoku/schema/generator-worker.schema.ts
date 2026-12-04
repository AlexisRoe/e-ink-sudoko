import { hasExactKeys, isIntegerInRange, isPlainObject } from "@/shared/utils/validation.utils";
import { isLevel } from "@/sudoku/schema/sudoku.schema";
import { hasUniqueSolution } from "@/sudoku/services/solver.service";
import type { GeneratedPuzzle, Level } from "@/sudoku/types/sudoku.types";

/** Asks the generator worker for one puzzle. `requestId` pairs the answer with the request. */
export interface GenerateRequest {
  /** Marks the message as a generate request. */
  type: "generate";
  /** Chosen by the client; echoed in the answer. */
  requestId: number;
  /** Exact level the puzzle must have. */
  level: Level;
  /** Unsigned 32-bit seed. */
  seed: number;
}

/** The worker's answer: the puzzle, or a failure without internal details. */
export type GenerateResponse =
  | {
      /** The puzzle was generated. */
      type: "generated";
      /** Id of the request this answers. */
      requestId: number;
      /** The generated puzzle, of exactly the requested level. */
      puzzle: GeneratedPuzzle;
    }
  | {
      /** Generation failed; the client rejects the request. */
      type: "failed";
      /** Id of the request this answers. */
      requestId: number;
    };

const MAX_REQUEST_ID = Number.MAX_SAFE_INTEGER;

/**
 * Validates a message received by the worker. Returns `null` for anything that is not exactly a
 * generate request, so the worker ignores it.
 */
export function parseGenerateRequest(data: unknown): GenerateRequest | null {
  if (!isPlainObject(data) || !hasExactKeys(data, ["type", "requestId", "level", "seed"]))
    return null;
  if (data.type !== "generate" || !isIntegerInRange(data.requestId, 0, MAX_REQUEST_ID)) return null;
  if (!isLevel(data.level) || !isIntegerInRange(data.seed, 0, 0xffffffff)) return null;

  return { type: "generate", requestId: data.requestId, level: data.level, seed: data.seed };
}

/**
 * Validates a generated puzzle from an untrusted source (the worker, or storage): both boards
 * well-formed, the solution being the puzzle's one and only solution, a known level and an optional
 * 32-bit seed. A puzzle with several solutions is rejected: the game could never be completed.
 */
export function parseGeneratedPuzzle(value: unknown): GeneratedPuzzle | null {
  if (!isPlainObject(value) || !hasExactKeys(value, ["level", "puzzle", "solution"], ["seed"])) {
    return null;
  }

  const { level, puzzle, solution, seed } = value;

  if (!isLevel(level) || typeof puzzle !== "string" || typeof solution !== "string") return null;
  if (!hasUniqueSolution(puzzle, solution)) return null;
  if (seed !== undefined && !isIntegerInRange(seed, 0, 0xffffffff)) return null;

  return seed === undefined ? { level, puzzle, solution } : { level, puzzle, solution, seed };
}

/** Validates a message received from the worker. Returns `null` for anything unexpected. */
export function parseGenerateResponse(data: unknown): GenerateResponse | null {
  if (!isPlainObject(data) || !isIntegerInRange(data.requestId, 0, MAX_REQUEST_ID)) return null;

  if (data.type === "failed" && hasExactKeys(data, ["type", "requestId"])) {
    return { type: "failed", requestId: data.requestId };
  }

  if (data.type !== "generated" || !hasExactKeys(data, ["type", "requestId", "puzzle"]))
    return null;

  const puzzle = parseGeneratedPuzzle(data.puzzle);

  return puzzle ? { type: "generated", requestId: data.requestId, puzzle } : null;
}
