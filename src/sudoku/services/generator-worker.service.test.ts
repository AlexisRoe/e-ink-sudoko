import { describe, expect, it, vi } from "vitest";
import { GenerationFailedError } from "@/sudoku/errors/sudoku.errors";
import * as generator from "@/sudoku/services/generator.service";
import { respondToGeneratorMessage } from "@/sudoku/services/generator-worker.service";

describe("respondToGeneratorMessage", () => {
  it("answers a valid request with the generated puzzle", () => {
    const response = respondToGeneratorMessage({
      type: "generate",
      requestId: 3,
      level: "beginner",
      seed: 11,
    });
    expect(response).toEqual({
      type: "generated",
      requestId: 3,
      puzzle: generator.generatePuzzle("beginner", 11),
    });
  });

  it.each([
    ["null", null],
    ["a string", "generate"],
    ["an unknown type", { type: "solve", requestId: 1, level: "beginner", seed: 1 }],
    ["an unknown level", { type: "generate", requestId: 1, level: "godlike", seed: 1 }],
    ["a negative seed", { type: "generate", requestId: 1, level: "beginner", seed: -1 }],
    ["a seed above 32 bits", { type: "generate", requestId: 1, level: "beginner", seed: 2 ** 32 }],
    ["a fractional request id", { type: "generate", requestId: 1.5, level: "beginner", seed: 1 }],
    ["an extra key", { type: "generate", requestId: 1, level: "beginner", seed: 1, eval: "x" }],
    ["a missing key", { type: "generate", requestId: 1, level: "beginner" }],
  ])("ignores %s", (_, message) => {
    expect(respondToGeneratorMessage(message)).toBeNull();
  });

  it("reports a failure without internal details", () => {
    vi.spyOn(generator, "generatePuzzle").mockImplementation(() => {
      throw new GenerationFailedError("expert");
    });
    expect(
      respondToGeneratorMessage({ type: "generate", requestId: 9, level: "expert", seed: 1 }),
    ).toEqual({ type: "failed", requestId: 9 });
  });
});
