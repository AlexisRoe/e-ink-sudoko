import { Button, Text, Title } from "e-ink-ui-lib";
import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "@/shared/utils/cx.utils";
import "@/ui/candidates/screen/screen.component.css";

/** Props accepted by {@link Screen}. */
export interface ScreenProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** The screen's name, shown as its only top-level heading. */
  title: ReactNode;
  /** A small uppercase line above the title, e.g. today's date on the home screen. */
  kicker?: ReactNode;
  /** Called by the "Back" button at the top; without it the screen has no Back button. */
  onBack?: () => void;
  /** The screen's sections, stacked below the header. */
  children?: ReactNode;
}

/**
 * The frame of a full-page screen for e-ink: a centred, width-limited column with a header (an
 * optional Back button, an optional kicker and the title) above a thick rule, then the content with
 * even spacing. Every screen uses it, so headers, padding and the Back button look the same
 * everywhere. Renders the page's `<main>` landmark; use one per page.
 *
 * @example
 * ```tsx
 * <Screen title="Settings" onBack={() => navigate(returnTo)}>
 *   <section>…</section>
 * </Screen>
 * ```
 */
export function Screen({ title, kicker, onBack, children, className, ...rest }: ScreenProps) {
  return (
    <main {...rest} className={cx("eink-screen", [className ?? "", Boolean(className)])}>
      <header className="eink-screen__header">
        {onBack && (
          <Button.Naked
            className="eink-screen__back"
            size="xl"
            iconLeft="arrow-left"
            onClick={onBack}
          >
            Back
          </Button.Naked>
        )}
        {kicker && (
          <Text as="span" className="eink-screen__kicker">
            {kicker}
          </Text>
        )}
        <Title size="1">{title}</Title>
      </header>
      {children}
    </main>
  );
}
