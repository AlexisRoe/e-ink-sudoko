/// <reference lib="webworker" />
import { respondToGeneratorMessage } from "@/sudoku/services/generator-worker.service";

/**
 * Generator worker: generates puzzles off the UI thread so the app never freezes, even for slow
 * Expert generation on e-ink devices. Invalid messages get no answer.
 */
declare const self: DedicatedWorkerGlobalScope;

self.onmessage = (event: MessageEvent<unknown>) => {
  const response = respondToGeneratorMessage(event.data);

  if (response) self.postMessage(response);
};
