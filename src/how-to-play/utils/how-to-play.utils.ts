import type { ExampleBoard } from "@/how-to-play/types/how-to-play.types";

/**
 * Turns an example board written as an 81-digit string (`0` = empty) into the values and givens
 * the board component shows. Meant for the guide's fixed examples, which are trusted constants.
 *
 * @example
 * const { values, givens } = exampleBoard(RULES_EXAMPLE);
 */
export function exampleBoard(text: string): ExampleBoard {
  const values = Array.from(text, Number);
  const givens = new Set(values.flatMap((value, cell) => (value ? [cell] : [])));

  return { values, givens };
}
