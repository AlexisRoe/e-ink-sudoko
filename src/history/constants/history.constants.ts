/** Filter value of the history screen that shows every level. */
export const ALL_LEVELS = "all";

/** Row labels of the games-per-day heatmap, one per weekday, Monday first. */
export const WEEKDAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;

/** Legend labels of the games-per-day heatmap, for its lightest and darkest shade. */
export const HEATMAP_LEGEND = { less: "Less", more: "More" } as const;
