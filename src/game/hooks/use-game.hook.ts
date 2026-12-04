import { useCallback, useEffect, useMemo, useState } from "react";
import { useElapsedTime } from "@/game/hooks/use-elapsed-time.hook";
import {
  abandonGame,
  addElapsed,
  autoSolveGame,
  canTakeHint,
  cellValue,
  conflictCells,
  eraseCell,
  fillAllNotes,
  hintsRemaining,
  isLockedCell,
  placeNumber,
  redoMove,
  remainingOf,
  restartGame,
  syncSettingsSnapshot,
  takeHint,
  toggleNote,
  undoMove,
  wrongCells,
} from "@/game/services/game.service";
import { useGameStore, useGameStoreApi } from "@/game/store/game-store.context";
import type { GameRecord } from "@/game/types/game.types";
import { useSettings } from "@/settings/store/settings-store.context";
import type { Settings } from "@/settings/types/settings.types";
import { CELL_COUNT } from "@/sudoku/constants/sudoku.constants";
import type { Technique } from "@/sudoku/types/sudoku.types";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** Everything the game screen shows and every input it handles. */
export interface UseGameReturn {
  /** The game, or `undefined` when no game has this id. */
  game: GameRecord | undefined;
  /** The current settings; they apply immediately, also mid-game. */
  settings: Settings;
  /** Digit selected for number-first input; `null` for none. */
  selectedDigit: number | null;
  /** The last tapped (or hint-revealed) cell; `null` for none. */
  selectedCell: number | null;
  /** Whether input toggles pencil marks; always `false` while the Notes setting is off. */
  notesMode: boolean;
  /** Pencil marks to draw; `undefined` while the Notes setting is off (stored notes are kept). */
  visibleNotes: readonly number[] | undefined;
  /** Cell whose number modal is open (cell-first input); `null` when closed. */
  modalCell: number | null;
  /** Digit emphasised on the board (selected digit or tapped number), if highlighting is on. */
  highlightDigit: number | null;
  /** Cells of the original puzzle, locked and shown bold. */
  givens: ReadonlySet<number>;
  /** Cells revealed by hints, locked like givens. */
  hinted: ReadonlySet<number>;
  /** Wrong cells to invert: empty unless "Show errors" is on. */
  errors: ReadonlySet<number>;
  /** Cells whose number repeats in its row, column or box: empty unless "Show conflicts" is on. */
  conflicts: ReadonlySet<number>;
  /** The board's 81 cell values in row-major order; `0` is empty. */
  values: number[];
  /** How many of each digit are missing, index = digit - 1. */
  remaining: number[];
  /** Hints the player may still take in this game. */
  hintsLeft: number;
  /** Whether the Hint button works: hints on, some left, game in progress. */
  canHint: boolean;
  /** Handles a tap on a cell (0–80) per the input model above. */
  pressCell: (cell: number) => void;
  /** Selects a digit (1–9) for number-first input; pressing it again releases it. */
  pressDigit: (digit: number) => void;
  /**
   * Selects a cell (0–80) for keyboard input, e.g. when arrow keys move focus: it is highlighted
   * like a tapped cell, but nothing is placed and the number modal stays closed. Invalid indexes
   * are ignored.
   */
  selectCell: (cell: number) => void;
  /**
   * Types a digit (1–9) into the selected cell, as a pencil mark in notes mode. Does nothing without
   * a selected cell, on a locked cell, in a finished game, or for any other value.
   */
  typeDigit: (digit: number) => void;
  /** Places (or, in notes mode, toggles as a note) a digit in the modal's cell and closes the modal. */
  chooseInModal: (digit: number) => void;
  /** Clears the modal's cell and closes the modal. */
  eraseInModal: () => void;
  /** Closes the number modal without a change. */
  closeModal: () => void;
  /** Undoes the last move; counters (mistakes, hints used) are not refunded. */
  undo: () => void;
  /** Whether there is a move to undo in a game in progress. */
  canUndo: boolean;
  /**
   * Redoes the last undone move. Redo lasts only while this screen is open, and any other move
   * (including a restart) discards it.
   */
  redo: () => void;
  /** Whether an undone move can be redone now. */
  canRedo: boolean;
  /**
   * Starts the puzzle over from its starting numbers (see `restartGame`); play time, mistakes and
   * hints used stay. It cannot be undone, so the screen asks first.
   */
  restart: () => void;
  /** Fills in every possible pencil mark as one undoable move; no-op unless {@link canFillNotes}. */
  fillNotes: () => void;
  /** Whether notes can be filled in: the Notes setting is on and the game in progress. */
  canFillNotes: boolean;
  /**
   * How the cell of the last hint follows from the board (`reveal` when no known technique
   * applies); `null` when the last move was not a hint.
   */
  hintTechnique: Technique | "reveal" | null;
  /** Clears the selected cell unless it is locked. */
  erase: () => void;
  /** Switches notes mode on or off; entering it releases the selected digit. */
  toggleNotesMode: () => void;
  /** Reveals the next logical cell, if a hint can be taken. */
  hint: () => void;
  /** Ends the game as abandoned, keeping the play time counted until now; no-op once finished. */
  abandon: () => void;
  /**
   * Fills in the solution and ends the game as solved automatically, keeping the play time counted
   * until now; no-op once finished.
   */
  solve: () => void;
}

/**
 * The game screen's state and input model (concept §3.2):
 * - number first: select a digit, then each tapped cell gets it (tapping it again clears it);
 * - cell first: with no digit selected, tapping an empty or player-filled cell opens the number modal;
 * - notes mode: both styles toggle pencil marks instead (only while the Notes setting is on);
 *   entering it releases the selected number;
 * - locked cells (givens, hints) only get selected, for highlighting.
 * Every change is saved immediately (autosave) together with the play time counted so far.
 *
 * @example
 * const view = useGame(gameId);
 * <SudokuBoard values={view.values} onCellPress={view.pressCell} ... />
 */
export function useGame(gameId: string): UseGameReturn {
  const store = useGameStoreApi();
  const game = useGameStore((state) => state.games[gameId]);
  const settings = useSettings();
  const [selectedDigit, setSelectedDigit] = useState<number | null>(null);
  const [selectedCell, setSelectedCell] = useState<number | null>(null);
  const [notesModeChosen, setNotesMode] = useState(false);
  // Turning the Notes setting off ends notes mode; turning it back on does not resume it.
  const notesMode = settings.notes && notesModeChosen;
  const [modalCell, setModalCell] = useState<number | null>(null);
  /** The game before each undo of this session, most recent last; redo pops from it. */
  const [redoStack, setRedoStack] = useState<readonly GameRecord[]>([]);
  const [hintTechnique, setHintTechnique] = useState<Technique | "reveal" | null>(null);

  // Redo belongs to one game; another game starts without it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: reset whenever the game id changes.
  useEffect(() => {
    setRedoStack([]);
    setHintTechnique(null);
  }, [gameId]);

  const inProgress = game?.status === "in_progress";
  const { takeElapsed } = useElapsedTime({
    active: inProgress,
    onFlush: (ms) => store.getState().updateGame(gameId, (g) => addElapsed(g, ms, Date.now())),
  });

  /**
   * Applies a change together with the play time counted until now, and saves it. Returns the game
   * as it was right before the change and whether the change did anything.
   */
  const applyTimed = useCallback(
    (move: (game: GameRecord, now: number) => GameRecord) => {
      const now = Date.now();
      const elapsed = takeElapsed();
      const outcome: { before: GameRecord | null; changed: boolean } = {
        before: null,
        changed: false,
      };
      // Time is added before the move: a move that ends the game stops it from accumulating time.
      store.getState().updateGame(gameId, (current) => {
        const before = addElapsed(current, elapsed, now);
        const after = move(before, now);
        outcome.before = before;
        outcome.changed = after !== before;
        return after;
      });
      return outcome;
    },
    [store, gameId, takeElapsed],
  );

  /** Applies a player move: like `applyTimed`, and a move that changes the game discards redo. */
  const apply = useCallback(
    (move: (game: GameRecord, now: number) => GameRecord) => {
      const { changed } = applyTimed(move);
      if (changed) {
        setRedoStack([]);
        setHintTechnique(null);
      }
    },
    [applyTimed],
  );

  useEffect(() => {
    store.getState().updateGame(gameId, (g) => syncSettingsSnapshot(g, settings));
  }, [store, gameId, settings]);

  const place = useCallback(
    (cell: number, digit: number) =>
      apply((g, now) =>
        notesMode
          ? toggleNote(g, cell, digit, now)
          : placeNumber(g, cell, digit, { autoRemoveNotes: settings.autoRemoveNotes }, now),
      ),
    [apply, notesMode, settings.autoRemoveNotes],
  );

  const pressCell = useCallback(
    (cell: number) => {
      setSelectedCell(cell);
      if (game?.status !== "in_progress" || isLockedCell(game, cell)) return;
      if (selectedDigit !== null) place(cell, selectedDigit);
      else setModalCell(cell);
    },
    [game, selectedDigit, place],
  );

  const pressDigit = useCallback((digit: number) => {
    setSelectedDigit((current) => (current === digit ? null : digit));
  }, []);

  const selectCell = useCallback((cell: number) => {
    if (Number.isInteger(cell) && cell >= 0 && cell < CELL_COUNT) setSelectedCell(cell);
  }, []);

  const typeDigit = useCallback(
    (digit: number) => {
      if (!Number.isInteger(digit) || digit < 1 || digit > DIGITS.length) return;
      if (selectedCell === null || game?.status !== "in_progress") return;
      if (isLockedCell(game, selectedCell)) return;
      place(selectedCell, digit);
    },
    [game, selectedCell, place],
  );

  const chooseInModal = useCallback(
    (digit: number) => {
      if (modalCell !== null) place(modalCell, digit);
      setModalCell(null);
    },
    [modalCell, place],
  );

  const eraseInModal = useCallback(() => {
    if (modalCell !== null) {
      const cell = modalCell;
      apply((g, now) => eraseCell(g, cell, now));
    }
    setModalCell(null);
  }, [modalCell, apply]);

  const closeModal = useCallback(() => setModalCell(null), []);
  const undo = useCallback(() => {
    const { before, changed } = applyTimed((g, now) => undoMove(g, now));
    if (changed && before) {
      setRedoStack((stack) => [...stack, before]);
      setHintTechnique(null);
    }
  }, [applyTimed]);
  const redo = useCallback(() => {
    const target = redoStack.at(-1);
    if (!target) return;
    const { changed } = applyTimed((g, now) => redoMove(g, target, now));
    // A redo that no longer fits the board (it changed meanwhile) is dropped with the rest.
    setRedoStack(changed ? redoStack.slice(0, -1) : []);
  }, [applyTimed, redoStack]);
  const restart = useCallback(() => apply(restartGame), [apply]);
  const canFillNotes = settings.notes && inProgress;
  const fillNotes = useCallback(() => {
    if (canFillNotes) apply(fillAllNotes);
  }, [apply, canFillNotes]);
  const erase = useCallback(() => {
    if (selectedCell === null) return;
    const cell = selectedCell;
    apply((g, now) => eraseCell(g, cell, now));
  }, [selectedCell, apply]);
  const toggleNotesMode = useCallback(() => {
    if (!settings.notes) return;
    // Entering notes mode releases the selected number, so the next tap starts a fresh choice.
    if (!notesMode) setSelectedDigit(null);
    setNotesMode(!notesMode);
  }, [settings.notes, notesMode]);

  useEffect(() => {
    if (!settings.notes) setNotesMode(false);
  }, [settings.notes]);
  const hint = useCallback(() => {
    const outcome: Pick<ReturnType<typeof takeHint>, "cell" | "technique"> = {
      cell: null,
      technique: null,
    };
    apply((g, now) => {
      const result = takeHint(g, settings, now);
      outcome.cell = result.cell;
      outcome.technique = result.technique;
      return result.game;
    });
    if (outcome.cell !== null) {
      setSelectedCell(outcome.cell);
      setHintTechnique(outcome.technique);
    }
  }, [apply, settings]);
  const abandon = useCallback(() => apply(abandonGame), [apply]);
  const solve = useCallback(() => apply(autoSolveGame), [apply]);

  const derived = useMemo(() => {
    if (!game) {
      return {
        givens: new Set<number>(),
        hinted: new Set<number>(),
        errors: new Set<number>(),
        conflicts: new Set<number>(),
        values: new Array<number>(CELL_COUNT).fill(0),
        remaining: DIGITS.map(() => 9),
      };
    }
    const givens = new Set<number>();
    for (let cell = 0; cell < CELL_COUNT; cell++) {
      if (game.puzzle.charAt(cell) !== "0") givens.add(cell);
    }
    return {
      givens,
      hinted: new Set(game.hintedCells),
      errors: new Set(settings.showErrors ? wrongCells(game) : []),
      conflicts: new Set(settings.showConflicts ? conflictCells(game) : []),
      values: Array.from(game.board, Number),
      remaining: DIGITS.map((digit) => remainingOf(game, digit)),
    };
  }, [game, settings.showErrors, settings.showConflicts]);

  const tappedValue = game && selectedCell !== null ? cellValue(game, selectedCell) : 0;
  const focusDigit = selectedDigit ?? (tappedValue || null);

  return {
    game,
    settings,
    selectedDigit,
    selectedCell,
    notesMode,
    visibleNotes: settings.notes ? game?.notes : undefined,
    modalCell,
    highlightDigit: settings.highlightSameNumber ? focusDigit : null,
    ...derived,
    hintsLeft: game ? hintsRemaining(game) : 0,
    canHint: game ? canTakeHint(game, settings) : false,
    pressCell,
    pressDigit,
    selectCell,
    typeDigit,
    chooseInModal,
    eraseInModal,
    closeModal,
    undo,
    canUndo: inProgress && (game?.moves.length ?? 0) > 0,
    redo,
    canRedo: inProgress && redoStack.length > 0,
    restart,
    fillNotes,
    canFillNotes,
    hintTechnique,
    erase,
    toggleNotesMode,
    hint,
    abandon,
    solve,
  };
}
