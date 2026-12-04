/**
 * The local calendar date of a moment as `YYYY-MM-DD` (device time zone). Used for daily puzzles
 * and streaks, which follow the player's calendar, not UTC.
 */
export function localDateKey(date: Date): string {
  const year = String(date.getFullYear()).padStart(4, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/**
 * The same local time `days` calendar days later (negative: earlier). Safe across daylight-saving
 * changes, unlike adding 24 hours.
 */
export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);

  return next;
}

/**
 * Milliseconds from `date` until the local calendar date changes (the next local midnight); a
 * whole day at midnight itself. Follows the device time zone, including daylight-saving days.
 *
 * @example
 * setTimeout(refreshToday, msUntilNextLocalDay(new Date()));
 */
export function msUntilNextLocalDay(date: Date): number {
  const nextMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);

  return nextMidnight.getTime() - date.getTime();
}

/** Formats a play time for people, e.g. `4:05` or `1:02:09`. Negative input is shown as `0:00`. */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = String(totalSeconds % 60).padStart(2, "0");

  return hours > 0
    ? `${hours}:${String(minutes).padStart(2, "0")}:${seconds}`
    : `${minutes}:${seconds}`;
}

/** Formats a timestamp as a short local date, e.g. `4 Dec 2026`. */
export function formatDate(timestamp: number): string {
  return new Date(timestamp).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

/** Formats a timestamp as a short local date and 24-hour time, e.g. `4 Dec 2026, 13:05`. */
export function formatDateTime(timestamp: number): string {
  const time = new Date(timestamp).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });

  return `${formatDate(timestamp)}, ${time}`;
}
