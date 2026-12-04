/** How many days, up to and including today, the history heatmap covers. */
export const HISTOGRAM_DAYS = 30;

/**
 * Strongest shade of a heatmap day; a day with this many games or more is shaded fully, so a few busy
 * days don't wash out the rest.
 */
export const HEAT_LEVEL_MAX = 5;

/** Days per heatmap column, Monday first. */
export const DAYS_PER_WEEK = 7;

/** Factor that turns a share (0–1) into a percentage. */
export const PERCENT = 100;
