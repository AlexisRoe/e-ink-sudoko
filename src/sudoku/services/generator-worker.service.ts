import {
  type GenerateResponse,
  parseGenerateRequest,
} from "@/sudoku/schema/generator-worker.schema";
import { generatePuzzle } from "@/sudoku/services/generator.service";

/**
 * What the generator worker answers to a message: a generated puzzle, `failed` (without internal
 * details) when generation threw, or `null` (no answer) when the message is not a valid request.
 */
export function respondToGeneratorMessage(data: unknown): GenerateResponse | null {
  const request = parseGenerateRequest(data);
  if (!request) return null;

  try {
    return {
      type: "generated",
      requestId: request.requestId,
      puzzle: generatePuzzle(request.level, request.seed),
    };
  } catch {
    return { type: "failed", requestId: request.requestId };
  }
}
