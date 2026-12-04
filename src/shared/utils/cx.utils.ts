/**
 * Joins an optional base class name with conditional class names, each paired with its condition.
 * Same contract as the `cx` helper of e-ink-ui-lib, which the lib does not export.
 *
 * @example
 * cx("eink-sudoku-board__cell", ["eink-sudoku-board__cell--given", isGiven])
 */
export function cx(
  base: string | undefined,
  ...conditions: Array<[className: string, condition: boolean]>
): string {
  const classes = base ? [base] : [];

  for (const [className, condition] of conditions) {
    if (condition) classes.push(className);
  }

  return classes.join(" ");
}
