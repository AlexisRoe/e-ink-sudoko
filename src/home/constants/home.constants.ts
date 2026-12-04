import type { DailyStatus } from "@/daily/types/daily.types";

/** How the home screen names each state of today's Daily. */
export const DAILY_STATUS_TEXT: Readonly<Record<DailyStatus, string>> = {
  not_started: "Not started",
  in_progress: "In progress",
  completed: "Completed",
  solved: "Solved automatically",
};

/** Long date format of the home screen header, e.g. "Friday, 4 December 2026". */
export const HOME_DATE_FORMAT: Intl.DateTimeFormatOptions = {
  weekday: "long",
  day: "numeric",
  month: "long",
  year: "numeric",
};

/** Locale of the home screen date; the app's texts are British English. */
export const HOME_DATE_LOCALE = "en-GB";
