import { GenerationFailedError } from "@/sudoku/errors/sudoku.errors";
import { parseGenerateResponse } from "@/sudoku/schema/generator-worker.schema";
import type { GeneratedPuzzle, Level } from "@/sudoku/types/sudoku.types";

/** Generates puzzles somewhere that does not block the UI (the generator worker in the app). */
export interface PuzzleGenerator {
  /**
   * Generates a puzzle of exactly `level` from `seed`.
   * @throws {GenerationFailedError} when generation failed, the answer was invalid, or the worker
   * crashed or stopped answering.
   */
  generate: (level: Level, seed: number) => Promise<GeneratedPuzzle>;
}

/** The part of a `Worker` the client needs; lets tests pass a fake. */
export interface WorkerLike {
  /** Sends a request to the worker. */
  postMessage: (message: unknown) => void;
  /** Subscribes to the worker's answers. */
  addEventListener(type: "message", listener: (event: MessageEvent<unknown>) => void): void;
  /** Subscribes to the worker crashing (`error`) or sending data that cannot be read (`messageerror`). */
  addEventListener(type: "error" | "messageerror", listener: (event: Event) => void): void;
  /** Stops the worker immediately; it answers nothing afterwards. */
  terminate: () => void;
}

/** Options of {@link createWorkerGenerator}. */
export interface WorkerGeneratorOptions {
  /**
   * Milliseconds the worker may stay silent while requests are pending before it counts as hung:
   * every pending request then fails and the worker is replaced. Omit to wait indefinitely.
   */
  stallTimeoutMs?: number;
}

/** A request waiting for the worker's answer. */
interface PendingRequest {
  /** The level asked for; an answer of another level is rejected. */
  level: Level;
  /** Settles the request with the generated puzzle. */
  resolve: (puzzle: GeneratedPuzzle) => void;
  /** Fails the request. */
  reject: (error: Error) => void;
}

/**
 * Creates a generator that talks to a generator worker. Requests are matched to answers by id, so
 * several can be in flight; an answer that fails validation is never used: its request fails.
 * When the worker crashes, cannot deliver a message, or stays silent for `stallTimeoutMs` while
 * requests are pending, every pending request fails with `GenerationFailedError` and the worker is
 * terminated; the next request starts a fresh one, so a crash never blocks "New game" for good.
 *
 * @param createWorker - Creates the worker lazily on first use, and again after a failure.
 * @example
 * const generator = createWorkerGenerator(
 *   () => new Worker(new URL("../workers/generator.worker.ts", import.meta.url), { type: "module" }),
 *   { stallTimeoutMs: GENERATOR_STALL_TIMEOUT_MS },
 * );
 * const puzzle = await generator.generate("expert", randomSeed());
 */
export function createWorkerGenerator(
  createWorker: () => WorkerLike,
  options: WorkerGeneratorOptions = {},
): PuzzleGenerator {
  let worker: WorkerLike | null = null;
  let nextId = 0;
  let stallTimer: ReturnType<typeof setTimeout> | null = null;
  const pending = new Map<number, PendingRequest>();

  const stopStallTimer = () => {
    if (stallTimer !== null) clearTimeout(stallTimer);
    stallTimer = null;
  };

  /** Restarts the silence countdown; it only runs while something is pending. */
  const watchForStall = () => {
    stopStallTimer();
    if (options.stallTimeoutMs === undefined || pending.size === 0) return;
    stallTimer = setTimeout(() => fail(), options.stallTimeoutMs);
  };

  /** Gives up on the current worker: every pending request fails and the next one starts anew. */
  const fail = () => {
    stopStallTimer();
    worker?.terminate();
    worker = null;
    const lost = [...pending.values()];
    pending.clear();
    for (const request of lost) request.reject(new GenerationFailedError(request.level));
  };

  const connect = (): WorkerLike => {
    if (worker) return worker;

    const created = createWorker();
    worker = created;
    // A late event from a replaced worker must not fail the requests of its successor.
    const ifCurrent = (handle: () => void) => () => {
      if (worker === created) handle();
    };
    created.addEventListener("error", ifCurrent(fail));
    created.addEventListener("messageerror", ifCurrent(fail));
    created.addEventListener("message", (event) => {
      if (worker !== created) return;
      const requestId = (event.data as { requestId?: unknown } | null)?.requestId;
      const request = typeof requestId === "number" ? pending.get(requestId) : undefined;
      if (!request || typeof requestId !== "number") return;

      pending.delete(requestId);
      watchForStall();
      const response = parseGenerateResponse(event.data);

      if (response?.type === "generated" && response.puzzle.level === request.level) {
        request.resolve(response.puzzle);
      } else {
        request.reject(new GenerationFailedError(request.level));
      }
    });

    return created;
  };

  return {
    generate(level, seed) {
      const requestId = nextId++;

      return new Promise<GeneratedPuzzle>((resolve, reject) => {
        const target = connect();
        pending.set(requestId, { level, resolve, reject });
        // Requests queue behind each other in the worker, so only silence counts, not total time.
        if (stallTimer === null) watchForStall();
        target.postMessage({ type: "generate", requestId, level, seed });
      });
    },
  };
}
