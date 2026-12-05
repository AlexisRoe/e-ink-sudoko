# 0001: Own TypeScript puzzle engine

- Status: accepted
- Date: 2026-12-04

## Context

The concept asks for generating, solving, rating and hinting, ideally by copying code from
[sudokuJS](https://github.com/pocketjoso/sudokuJS) (MIT), or taking inspiration from
[Interactive-Sudoku-Solver](https://github.com/sigh/Interactive-Sudoku-Solver). Requirements that shape the
engine:

- levels are defined by the hardest technique needed (Beginner: singles; Medium: pairs, triples, pointing,
  box-line; Expert: X-Wing, Swordfish, XY-Wing);
- every puzzle has exactly one solution;
- the Daily must be the same on every device, so generation must be reproducible from a seed;
- generation runs in a Web Worker, so the engine must be framework- and DOM-free;
- a hint is "the cell a logical solver would fill next".

sudokuJS is a jQuery plugin that mixes board rendering, input handling and solving, draws randomness from
`Math.random` (no seed) and has no X-Wing, Swordfish or XY-Wing. Interactive-Sudoku-Solver is a much larger
constraint solver for many variants, more than this app needs.

[sudoku-core](https://github.com/komeilmehranfar/sudoku-core) (MIT, evaluated 2026-12-05 at v4.1.1) is a
dependency-free TypeScript engine with 31 techniques, a 10-band rating (L1–L10), seeded generation, a uniqueness
check and teaching hints. It is published to npm with provenance and has a single maintainer. v4 was a rewrite
released in October 2026. See "Alternatives reconsidered" for why it was not adopted.

## Decision

Write a small, typed engine in `src/sudoku/` (decided with the project owner):

- `techniques.service.ts`: one pure finder per technique, returning the next deduction
  (placement or eliminations) on a candidate-bitmask state;
- `solver.service.ts`: logical solving (easiest technique first), rating, solution counting by search, hints;
- `generator.service.ts`: seeded generation (mulberry32 in `prng.utils.ts`) that digs cells out of a random full
  grid while the puzzle stays logically solvable within the target level, and keeps only puzzles rated exactly at
  that level;
- the technique-to-level mapping and tunables live in `sudoku.constants.ts`.

sudokuJS was read as a reference for the set and order of strategies; **no code was copied**, so no third-party
licence notice is needed. Should code be copied later, its licence goes next to it (`src/sudoku/engine/LICENSE`).

## Consequences

- Puzzles are deterministic per seed *for a given engine version*. Stored games keep their puzzle and solution as
  81-character strings, so engine changes never break saved games. A changed engine may change future Dailies,
  which is acceptable (all devices on the same version agree).
- Logical solvability within a level implies a unique solution, so uniqueness is cheap to guarantee.
  Since v1.0.0 it is also verified rather than only implied: the generator accepts a puzzle only when an
  independent search finds exactly one solution and logical solving reaches that same board, and puzzles from
  untrusted sources (worker replies, the stored stock, games in progress from storage or an import) are rejected
  unless `hasUniqueSolution` holds. A sweep test checks 152 seeds per run across all levels (100 Beginner, 40 Medium, 12 Expert); a
  one-off sweep of 460 puzzles (200 Beginner, 200 Medium, 60 Expert) found no puzzle without a unique solution.
- Generation is fast (tens to a few hundred ms for Expert on a laptop); a stock of 3 per level hides it on slow
  e-ink devices.

## Alternatives reconsidered (2026-12-05)

Replacing this engine with sudoku-core, or copying its code, was evaluated and rejected:

- **Its rating cannot express our levels.** It rates by the rank of the hardest technique plus a bump for long,
  grinding solves. Its L6 groups X-Wing with hidden pairs and triples, and its solver tries X-Wing before hidden
  pair. Telling Medium from Expert would still need our own rating on top of its step list.
- **Seeded generation has no time limit.** With a seed it tries up to 500 grids (about 30 ms each on a laptop),
  which is a risk for the Daily on slow e-ink devices.
- **Large migration for no player-visible gain.** The board format (`(number | null)[]`) and free-form technique
  names differ from ours. The game schema, `game.service.ts`, the generator worker, the constants and all engine
  tests would change, and every future Daily would differ.
- **Copying is worse than depending on it.** It ships 31 techniques where 11 are needed. The code would need a
  rewrite to this repo's conventions plus a licence notice, and would no longer receive upstream fixes.

**Revisit when** the app wants more than three levels, techniques beyond XY-Wing and Swordfish, or teaching hints
with cell highlights. Then add sudoku-core as a pinned npm dependency behind an adapter in `src/sudoku/`, not as
copied code.
