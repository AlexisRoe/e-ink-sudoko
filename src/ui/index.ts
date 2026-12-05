/**
 * The app's only entry point to UI components: everything from e-ink-ui-lib that the app uses, plus
 * the candidate components built here following the lib's conventions until they move into the lib.
 * Import UI from `@/ui/index`, never from `e-ink-ui-lib` directly.
 */
import "e-ink-ui-lib/style.css";

export type { ButtonProps, HeatmapCell } from "e-ink-ui-lib";
export {
  Button,
  Divider,
  downloadFile,
  EinkProvider,
  Heatmap,
  Inverted,
  Modal,
  Segmented,
  Select,
  Space,
  Text,
  Title,
  Toggle,
} from "e-ink-ui-lib";
export type { NumberPadProps } from "@/ui/candidates/number-pad/number-pad.component";
export { NumberPad } from "@/ui/candidates/number-pad/number-pad.component";
export type { ScreenProps } from "@/ui/candidates/screen/screen.component";
export { Screen } from "@/ui/candidates/screen/screen.component";
export type { SudokuBoardProps } from "@/ui/candidates/sudoku-board/sudoku-board.component";
export { SudokuBoard } from "@/ui/candidates/sudoku-board/sudoku-board.component";
