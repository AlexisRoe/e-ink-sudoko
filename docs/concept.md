# Sudoku: Concept

An app to play Sudoku, built to be played on low-latency e-ink screens in portrait mode. It is an offline-first
PWA in English. All data stays on the device.

This document describes **what** the app does. Every feature has acceptance criteria (AC). They are the
requirements that tests must prove (see `AGENTS.md`).

## 1. Foundations

### 1.1 Sources

- Use the app in `/prototype` as visual and interaction inspiration (layout, typography, density).
- The PWA icons and favicons are drawn by `npm run icons` (`scripts/generate-icons.mjs`).
- Puzzle engine: copy the needed code from [sudokuJS](https://github.com/pocketjoso/sudokuJS) (MIT) for
  generating, solving, rating and hinting. Alternatively take inspiration from
  [Interactive-Sudoku-Solver](https://github.com/sigh/Interactive-Sudoku-Solver). **Copy, do not install.**
  - Copied code keeps its original license and copyright notice next to it (e.g. `src/sudoku/engine/LICENSE`).
    Check the license of every source before copying.
  - Record the choice of engine, and why, in an ADR (`docs/decisions/`).

### 1.2 PWA, offline and updates

- The app works fully offline after the first visit. It makes no network requests for any feature.
- Manifest: `display: standalone`, `orientation: portrait`, black/white theme colours, icons from `public/icons`.
- Updates install automatically in the background. They are **applied on the next app launch, never by reloading
  during a game**.

AC:
- After the first load, the app starts and a full game can be played with the network disabled.
- A new version found while a game is open does not reload the page; the next launch runs the new version.

### 1.3 Persistence

- All data lives in IndexedDB (not localStorage).
- The app calls `navigator.storage.persist()` so the browser does not evict data.
- Persisted data is untrusted: it is validated when loaded, and invalid records are skipped without crashing.
  Schema changes need a migration and a bumped `SCHEMA_VERSION`.
- **Autosave after every move.** Closing the tab or app never loses progress.

### 1.4 E-ink constraints

- No animations, transitions, live counters or anything that redraws without user input.
- Pure black and white. State is shown by **inversion, bold weight, underline or border thickness**, never colour
  or grey shades.
- Large touch targets (at least 48 px). No hover-only interactions.
- Prefer always-visible controls over modals for frequent actions: every modal open and close costs an extra
  e-ink refresh.

## 2. Puzzles

### 2.1 Difficulty levels

There are three levels: **Beginner**, **Medium** and **Expert**. They are defined by the hardest solving technique
a puzzle needs, not by the number of givens:

| Level    | Techniques required (at most)                             |
| -------- | --------------------------------------------------------- |
| Beginner | Naked and hidden singles                                  |
| Medium   | + Naked/hidden pairs and triples, pointing/box-line reduction |
| Expert   | + X-Wing, Swordfish, XY-Wing and similar                  |

The exact technique mapping lives in `sudoku.constants.ts` so it can be tuned.

### 2.2 Generation

- Every puzzle has **exactly one solution**.
- Generation runs in a **Web Worker** so the UI never freezes.
- The app keeps a **small stock of pre-generated puzzles per level** in IndexedDB (e.g. 3) and refills it in the
  background. "New game" is therefore instant, even on slow e-ink devices.
- Each game stores the **puzzle and its solution as 81-character strings**. These, not a seed, are the source of
  truth, so old games stay valid even when the engine changes. The seed, if any, is kept only as metadata.

AC:
- Every generated puzzle has exactly one solution and is rated at the requested level.
- Starting a new game with a filled stock does not wait for generation.
- The UI stays responsive while a puzzle is being generated.

### 2.3 Daily puzzle

- One **Daily** puzzle per calendar day (device local time). It is generated offline from a seed derived from the
  date, so devices playing it at the same level get the same puzzle.
- Level: the **Daily level** setting (default **Medium**), chosen per device. Devices with different Daily levels
  get different puzzles on the same day; this is intended, as there is no sharing or comparison between devices.
  A Daily already started or finished keeps its level.
- If the day's puzzle cannot be generated from its seed, the next of the day's fixed fallback seeds is tried
  (three in all, the same order on every device).
- An unfinished Daily stays playable on its day and the day after (for a game that runs past midnight). Older
  unfinished Dailies are marked abandoned when the app starts; their board and play time are kept in History.
- "Today" moves on at local midnight, also while the home screen stays open, and tapping the Daily always opens
  the Daily of the moment it is tapped.
- Once started, the daily puzzle is stored like any other game (puzzle and solution strings).
- The home screen shows whether today's Daily is not started, in progress, completed or solved automatically.

AC:
- The same date and level always produce the same daily puzzle; different dates produce different puzzles.
- The daily puzzle can be completed only once per day; afterwards it is shown as completed.
- A Daily solved automatically ("Solve puzzle") is done for that day too, without counting as completed.
- At startup, an unfinished Daily dated two or more days ago is abandoned; yesterday's stays open.

## 3. Screens

### 3.1 Home screen

Shown when the app opens. It contains:

- **Continue**: resumes the last unfinished game (hidden if there is none). Shows the level and progress (e.g.
  "Medium · 42/81").
- **New game**: choose Beginner, Medium or Expert.
- **The Daily**: start or continue today's daily puzzle.
- **Stats overview**: current day streak, best streak and Daily streak (see 4.4).
- **Last 5 results**: level, date, result (completed or abandoned), time, hints used.
- Navigation to **History**, **Settings** and **How to play**.

AC:
- With an unfinished game, Continue restores the exact board, notes, undo history and elapsed time.
- Starting a new game while one is unfinished asks for confirmation. On confirmation, the old game is marked
  abandoned.
- The last 5 results are shown newest first; with fewer than 5 games only those are shown; with none, an empty
  state is shown.

### 3.2 Game screen

Layout (portrait, top to bottom):

1. Header: level, menu button.
2. The 9×9 board, with thick 3×3 box borders.
3. Number row 1–9. Each number shows how many are still missing, and is marked as done when all 9 are placed.
4. Tool row: **Undo**, **Redo**, **Erase**, **Notes** (toggle), **Hint** (with remaining count, e.g. "Hint 2").

There is **no visible timer**. Elapsed time is tracked silently (see 4.3).

#### Input model

- **Number first:** tap a number to select it (inverted). Then each tapped cell gets that number. Tapping a cell
  that already holds the selected number clears it. Tapping the selected number again deselects it.
- **Cell first:** with no number selected, tapping an empty or user-filled cell opens a **number modal** (1–9 plus
  Erase). Choosing a number places it and closes the modal.
- **Notes mode:** with Notes on, both input styles toggle a small pencil mark in the cell instead of placing a
  number. Turning notes mode on releases the selected number; while it is on, the board border is dashed and the
  header reads "Notes mode". With the Notes setting off, the Notes button and the pencil marks are hidden.
- **Keyboard** (tablets with a keyboard, screen readers): the board is one Tab stop; arrow keys, Home and End
  move between cells and select them, digits 1–9 type into the selected cell (a pencil mark in notes mode),
  Backspace or Delete erase it, and Enter or Space act like a tap. Givens and hinted cells stay locked.
- **Given cells** (part of the original puzzle) are shown in bold and can never be changed.
- **Highlight same number:** when a number is selected, or a filled cell is tapped, all cells with that number
  are emphasised (bold/underline). Notes containing that number are emphasised too.

#### Tools

- **Undo:** reverts the last move (number placed or cleared, note toggled, hint). Unlimited within a game, and it
  survives reloads.
- **Redo:** brings back the last undone move, also several in a row. It lasts only while the game screen is
  open; any other move discards it.
- **Erase:** clears a user-filled number and the notes of the selected cell. Does nothing on given or hinted cells.
- **Auto-remove notes** (setting, default on): placing a number removes that number from the notes in its row,
  column and box.

#### Hints

- Shown only if hints are enabled in settings (default: on, **3 per game**).
- A hint **reveals the next cell**: the cell a logical solver would fill next (the easiest deduction) on the
  current board. Only givens and correct entries are used for the calculation; wrong entries are ignored.
- The revealed cell gets its solution value, is marked as hinted (e.g. underlined) and is locked like a given.
- The revealed cell is shown briefly selected so the player sees where it went.
- The header names the technique that finds the cell (e.g. "Hint: Hidden single") until the next move, or
  "Hint: revealed" when no known technique applies.
- When no hints are left, the button is disabled and shows "0".

#### Errors

- Setting **Show errors** (default: off). When on, every user-filled number that differs from the solution is
  shown **inverted** (white on black).
- Switching it on mid-game takes effect immediately.
- Setting **Show conflicts** (default: off). When on, every number that repeats in its row, column or box is
  **struck through**, givens included. It never compares with the solution, so it only points out what the
  board already shows.
- Whatever the setting, the game counts **mistakes** (numbers placed that differ from the solution) for history.
  Each wrong number counts once per cell: placing it there again, after erasing, undoing or restarting, adds
  no mistake.

#### Completion

- When all 81 cells match the solution, the game is completed. The board locks and a finish screen shows level,
  time, hints used, mistakes, and whether it was a new best time for the level.
- Finish actions: New game (same level), Home.

#### Menu (modal)

Two groups, set apart by a small gap: New game · How to play · Restart puzzle · Abandon game, then
Settings · Fill in all notes · Solve puzzle · Home.

- **Fill in all notes** (only with the Notes setting on) writes every possible pencil mark into every empty cell,
  replacing the notes there. It is one move: a single Undo takes it back.
- **Restart puzzle** asks for confirmation and puts the board back to the starting numbers, clearing notes,
  hinted cells and the undo history. Time, mistakes and hints used stay, so a restart never improves a result.

- **Solve puzzle** asks for confirmation, fills in the solution and ends the game as solved automatically. The
  board stays for inspection with the starting numbers inverted; New game and Home replace the controls. Such
  games never count for statistics, best times or streaks.
- **Abandon game** asks for confirmation, marks the game abandoned and returns home.
- **Home** keeps the game in progress (it can be continued).

AC (selection):
- Placing a number in number-first and in cell-first mode results in the same board state.
- A whole game can be played with the keyboard alone.
- Given and hinted cells cannot be changed by any input, including Erase.
- Undo after any sequence of moves restores the exact previous board and notes.
- A hint fills the next logically deducible cell with the correct value and decreases the remaining count; with 0
  left or hints disabled, no hint can be taken.
- With Show errors on, exactly the wrong cells are inverted; with it off, none are.
- With Show conflicts on, exactly the repeated numbers are struck through; with it off, none are.
- Completing the board stores the game as completed with its finish time.

### 3.3 History screen

- Lists all games, newest first: level, date started, status (in progress, completed, abandoned, solved
  automatically), time, hints used, mistakes, Daily marker.
- Filter by level.
- Per level: games completed, best time and average time.
- A heatmap (one column per week) of the games started per day over the last 30 days (following the level filter).
- Tapping an in-progress game continues it.

AC:
- Every game ever started is listed with correct status and values.
- Best and average times use only completed games.
- The completion rate per level is completed games out of finished games (completed, abandoned or solved
  automatically), as a whole percentage; games in progress do not count.

### 3.4 Settings

| Setting               | Default | Effect                                        |
| --------------------- | ------- | --------------------------------------------- |
| Hints                 | On      | Shows the Hint button (3 per game)            |
| Show errors           | Off     | Inverts wrong numbers on the board            |
| Show conflicts        | Off     | Strikes through numbers that repeat           |
| Notes                 | On      | Shows the Notes button and pencil marks       |
| Auto-remove notes     | On      | Placing a number clears it from related notes |
| Highlight same number | On      | Emphasises equal numbers and notes            |
| Daily level           | Medium  | Level of the next Daily puzzle (dropdown)     |

Plus these actions:
- **Refresh screen**: a full black/white flash to clear e-ink ghosting.
- **Export data**: download all games and settings as a JSON file.
- **Import data**: restore from such a file. The file is validated strictly; invalid files are rejected with a
  clear message and change nothing. Unfinished Dailies dated before yesterday are imported as abandoned, as at
  startup. A file with unfinished games the app cannot produce (two regular games, two Dailies of one date, a
  Daily dated after tomorrow) is rejected before any puzzle is checked.
- About: app name, version, the commit it was built from and the build time.

Settings changes apply immediately (also mid-game) and are persisted. Each game stores a snapshot of the
settings that were active, so history shows whether a game was played with hints or shown errors.

AC:
- Changed settings survive an app restart.
- Exporting and importing again results in identical data.
- Importing a malformed, oversized or wrong-schema file is rejected and leaves existing data untouched.
- A crafted file full of unfinished games is rejected without solving their puzzles.

### 3.5 How to play

A static screen, reachable from Home and the game menu, with short sections and small example boards:

1. **The rules:** fill the grid so that every row, every column and every 3×3 box contains the numbers 1–9
   exactly once. Given numbers cannot be changed. Every puzzle has exactly one solution.
2. **Using the app:** number-first vs. cell-first input, notes mode, undo, erase, hints, show errors, Daily.
3. **Tips and techniques**, ordered by difficulty:
   - Scanning: look along rows and columns for where a number must go in a box.
   - Naked single: a cell where only one number is possible.
   - Hidden single: a number that fits in only one cell of a row, column or box.
   - Use notes: pencil in candidates once scanning stops giving results.
   - Naked pair: two cells in a unit with the same two candidates. Remove those candidates from the rest of the
     unit.
   - Pointing: if a number's candidates in a box all lie in one row or column, remove it from the rest of that
     row or column.
   - X-Wing (Expert): a number that fits in exactly two cells in each of two rows, in the same two columns. Remove
     it from the rest of those columns.
   - Never guess: every puzzle here can be solved by logic alone.

AC:
- The screen is reachable from Home and from the game menu, and works offline.
- Returning from it to a game restores the game unchanged.

## 4. Data

### 4.1 Game record

| Field            | Meaning                                                   |
| ---------------- | --------------------------------------------------------- |
| `id`             | `crypto.randomUUID()`                                     |
| `level`          | `beginner` \| `medium` \| `expert`                        |
| `isDaily`        | Whether it is a daily puzzle, plus its date (`YYYY-MM-DD`)|
| `puzzle`         | 81 chars, `0` = empty                                     |
| `solution`       | 81 chars                                                  |
| `seed`           | Optional metadata                                         |
| `board`, `notes` | Current state                                             |
| `hintedCells`    | Indices of cells revealed by hints                        |
| `moves`          | Undo history                                              |
| `status`         | `in_progress` \| `completed` \| `abandoned` \| `auto_solved` |
| `elapsedMs`      | Active play time                                          |
| `hintsUsed`, `mistakes` | Counters                                           |
| `wrongDigits`    | Per cell, the wrong numbers already counted as mistakes   |
| `settingsSnapshot` | Settings active during the game                         |
| `createdAt`, `updatedAt`, `finishedAt` | Unix ms (`Date.now()`)              |

### 4.2 Retention

All games are kept. At least the last unfinished game must always be continuable.

### 4.3 Time tracking

- Elapsed time counts only while the game screen is visible: it pauses on `visibilitychange` and when leaving the
  game, and resumes on return.
- It is never shown live; only on the finish screen and in history.

### 4.4 Streaks

- **Day streak:** consecutive calendar days (local time) with at least one completed game. A day without a
  completed game resets it to 0 (shown from the next day on).
- **Best streak:** the longest day streak ever.
- **Daily streak:** like the day streak, but only days with a completed Daily count.

AC:
- Completing games on consecutive days increases the streak; a missed day resets it; several games on one day
  count once.

## 5. Out of scope

Accounts, cloud sync, multiplayer, leaderboards, colour themes, sound, animations, ads, analytics, other puzzle
variants (Killer, 16×16, …), and any network access.
