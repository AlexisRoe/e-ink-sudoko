/**
 * Where today's Daily stands, as shown on the home screen. `solved` means it was solved
 * automatically: done for the day, but not a completion.
 */
export type DailyStatus = "not_started" | "in_progress" | "completed" | "solved";
