/**
 * How many seeds a day's Daily tries, in a fixed order, before it gives up. Generation is
 * deterministic, so a seed that fails once fails all day; the further seeds keep the Daily playable
 * while every device still tries the same seeds in the same order.
 */
export const DAILY_SEED_ATTEMPTS = 3;

/**
 * How many days an unfinished Daily stays open after its date: 1 keeps yesterday's Daily playable
 * (someone may still be solving it past midnight); older ones are closed as abandoned at startup.
 */
export const DAILY_GRACE_DAYS = 1;
