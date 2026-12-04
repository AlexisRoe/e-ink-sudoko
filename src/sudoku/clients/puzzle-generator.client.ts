import { GenerationFailedError } from "@/sudoku/errors/sudoku.errors";
import { parseGenerateResponse } from "@/sudoku/schema/generator-worker.schema";
import type { GeneratedPuzzle, Level } from "@/sudoku/types/sudoku.types";

/** Generates puzzles somewhere that does not block the UI (the generator worker in the app). */
export interface PuzzleGenerator {
  /**
   * Generates a puzzle of exactly `level` from `seed`.
   * @throws {GenerationFailedError} when generation failed or the answer was invalid.
   */
  generate: (level: Level, seed: number) => Promise<GeneratedPuzzle>;
}

/** The part of a `Worker` the client needs; lets tests pass a fake. */
export interface WorkerLike {
  /** Sends a request to the worker. */
  postMessage: (message: unknown) => void;
  /** Subscribes to the worker's answers. */
  addEventListener: (type: "message", listener: (event: MessageEvent<unknown>) => void) => void;
}

/**
 * Creates a generator that talks to a generator worker. Requests are matched to answers by id, so
 * several can be in flight; an answer that fails validation is never used: its request fails.
 *
 * @param createWorker - Creates the worker lazily on first use.
 * @example
 * const generator = createWorkerGenerator(
 *   () => new Worker(new URL("../workers/generator.worker.ts", import.meta.url), { type: "module" }),
 * );
 * const puzzle = await generator.generate("expert", randomSeed());
 */
export function createWorkerGenerator(createWorker: () => WorkerLike): PuzzleGenerator {
  let worker: WorkerLike | null = null;
  let nextId = 0;
  const pending = new Map<
    number,
    { level: Level; resolve: (puzzle: GeneratedPuzzle) => void; reject: (error: Error) => void }
  >();

  const connect = (): WorkerLike => {
    if (worker) return worker;

    worker = createWorker();
    worker.addEventListener("message", (event) => {
      const requestId = (event.data as { requestId?: unknown } | null)?.requestId;
      const request = typeof requestId === "number" ? pending.get(requestId) : undefined;
      if (!request || typeof requestId !== "number") return;

      pending.delete(requestId);
      const response = parseGenerateResponse(event.data);

      if (response?.type === "generated" && response.puzzle.level === request.level) {
        request.resolve(response.puzzle);
      } else {
        request.reject(new GenerationFailedError(request.level));
      }
    });

    return worker;
  };

  return {
    generate(level, seed) {
      const requestId = nextId++;

      return new Promise<GeneratedPuzzle>((resolve, reject) => {
        pending.set(requestId, { level, resolve, reject });
        connect().postMessage({ type: "generate", requestId, level, seed });
      });
    },
  };
}
