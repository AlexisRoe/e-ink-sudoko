/**
 * How many seeds a day's Daily tries, in a fixed order, before it gives up. Generation is
 * deterministic, so a seed that fails once fails all day; the further seeds keep the Daily playable
 * while every device still tries the same seeds in the same order.
 */
export const DAILY_SEED_ATTEMPTS = 3;
