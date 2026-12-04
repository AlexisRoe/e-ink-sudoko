import type { HTMLAttributes } from "react";
import { cx } from "@/shared/utils/cx.utils";
import "@/ui/candidates/number-pad/number-pad.component.css";

const DIGITS = [1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

/** Props accepted by {@link NumberPad}. */
export interface NumberPadProps extends Omit<HTMLAttributes<HTMLFieldSetElement>, "role"> {
  /** Accessible name of the pad, e.g. "Numbers". */
  label: string;
  /** How many of each digit are still missing, indexed by digit - 1 (9 entries). `0` marks it done. */
  remaining: readonly number[];
  /** The selected digit, shown inverted and pressed; `null` for none. */
  selectedDigit: number | null;
  /** Called with the tapped digit (1–9). */
  onDigitPress: (digit: number) => void;
  /** Disables every key, e.g. once the puzzle is solved. */
  disabled?: boolean;
}

/**
 * A row of the digits 1–9 for e-ink, each showing how many are still missing ("3 left") or that it
 * is done. The selected digit is inverted; done digits are struck through. Keys stay tappable when
 * done, so a placed number can still be selected for highlighting or clearing.
 *
 * @example
 * ```tsx
 * <NumberPad label="Numbers" remaining={counts} selectedDigit={5} onDigitPress={select} />
 * ```
 */
export function NumberPad({
  label,
  remaining,
  selectedDigit,
  onDigitPress,
  disabled = false,
  className,
  ...rest
}: NumberPadProps) {
  return (
    <fieldset
      {...rest}
      aria-label={label}
      className={cx("eink-number-pad", [className ?? "", Boolean(className)])}
    >
      <div className="eink-number-pad__keys">
        {DIGITS.map((digit) => {
          const left = remaining[digit - 1] ?? 0;
          const done = left === 0;
          const selected = selectedDigit === digit;
          const caption = done ? "done" : `${left} left`;

          return (
            <button
              key={digit}
              type="button"
              disabled={disabled}
              aria-pressed={selected}
              aria-label={`${digit}, ${caption}`}
              className={cx(
                "eink-number-pad__key",
                ["eink-number-pad__key--selected", selected],
                ["eink-number-pad__key--done", done],
              )}
              onClick={() => onDigitPress(digit)}
            >
              <span className="eink-number-pad__digit">{digit}</span>
              <span className="eink-number-pad__caption">{caption}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
