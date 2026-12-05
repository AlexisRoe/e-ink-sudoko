import { CHECK_BOARD_MESSAGES, CHECK_BOARD_TITLE } from "@/game/constants/game.constants";
import type { CheckResult } from "@/game/types/game.types";
import { Button, Modal, Text } from "@/ui/index";

/** Props accepted by {@link CheckBoardModal}. */
export interface CheckBoardModalProps {
  /** Result of "Check board" to show; `null` closes the modal. */
  result: CheckResult | null;
  /** Called when the player continues or dismisses the modal. */
  onClose: () => void;
}

/**
 * The answer to the "Check board" menu action: only whether the board looks good so far, never which
 * cell is wrong, with Continue to return to the game.
 */
export function CheckBoardModal({ result, onClose }: CheckBoardModalProps) {
  return (
    <Modal
      open={result !== null}
      size="sm"
      overlay="transparent"
      title={CHECK_BOARD_TITLE}
      aria-label={CHECK_BOARD_TITLE}
      onClosed={onClose}
    >
      <Modal.Close aria-label="Close" />
      {result && <Text>{CHECK_BOARD_MESSAGES[result]}</Text>}
      <Button size="xl" fullWidth onClick={onClose}>
        Continue
      </Button>
    </Modal>
  );
}
