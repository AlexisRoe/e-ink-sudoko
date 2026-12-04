/**
 * How long the generator worker may stay silent while puzzles are requested before it counts as
 * hung, in milliseconds. It is then replaced and the pending requests fail, so "New game" offers a
 * retry instead of "Preparing…" forever. Generous, because one Expert puzzle can take tens of
 * seconds on a slow e-ink device and a false alarm throws that work away.
 */
export const GENERATOR_STALL_TIMEOUT_MS = 120_000;
