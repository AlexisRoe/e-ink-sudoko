import { Button, Modal } from "@/ui/index";
import "@/game/components/number-modal/number-modal.component.css";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** Props accepted by {@link NumberModal}. */
export interface NumberModalProps {
  /** Cell the modal is open for (0–80); `null` closes it. */
  cell: number | null;
  /** In notes mode, choosing a digit toggles a pencil mark instead of placing it. */
  notesMode: boolean;
  /** Called with the chosen digit (1–9); the modal closes afterwards. */
  onChoose: (digit: number) => void;
  /** Clears the cell (value or notes); the modal closes afterwards. */
  onErase: () => void;
  /** Called when the modal is dismissed without a choice. */
  onClose: () => void;
}

/**
 * Number picker for cell-first input: 1–9 plus Erase for the tapped cell. Choosing closes it.
 */
export function NumberModal({ cell, notesMode, onChoose, onErase, onClose }: NumberModalProps) {
  const position = cell === null ? "" : `row ${Math.floor(cell / 9) + 1}, column ${(cell % 9) + 1}`;

  return (
    <Modal
      open={cell !== null}
      size="sm"
      overlay="transparent"
      title={notesMode ? `Note for ${position}` : `Number for ${position}`}
      aria-label={notesMode ? `Note for ${position}` : `Number for ${position}`}
      onClosed={onClose}
    >
      <Modal.Close aria-label="Close" />
      <div className="eink-number-modal__digits">
        {DIGITS.map((digit) => (
          <Button.Outlined key={digit} size="xl" fullWidth onClick={() => onChoose(digit)}>
            {digit}
          </Button.Outlined>
        ))}
      </div>
      <Button.Outlined size="xl" fullWidth onClick={onErase}>
        Erase
      </Button.Outlined>
    </Modal>
  );
}
