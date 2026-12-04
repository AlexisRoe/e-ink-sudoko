import { act, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { DAILY_SEED_ATTEMPTS } from "@/daily/constants/daily.constants";
import { useDaily } from "@/daily/hooks/use-daily.hook";
import { dailySeed } from "@/daily/services/daily.service";
import { useNavigation } from "@/shared/store/navigation.store";
import { GenerationFailedError } from "@/sudoku/errors/sudoku.errors";
import type { Level } from "@/sudoku/types/sudoku.types";
import { createTestServices, renderAppHook } from "@/test/app-test.utils";

const DAY = "2026-12-04";
const NEXT_DAY = "2026-12-05";
/** Local noon of `DAY` and of the day after. */
const NOON = new Date(2026, 11, 4, 12).getTime();
const NEXT_NOON = new Date(2026, 11, 5, 12).getTime();

/** A clock the test moves by hand. */
function testClock(start: number) {
  const clock = { time: start, now: () => clock.time };
  return clock;
}

/** Test services whose generator fails for the first `failures` requests. */
function servicesFailingFirst(failures: number) {
  const services = createTestServices();
  const real = services.generator.generate;
  const seeds: number[] = [];
  services.puzzles.generator = {
    generate: (level: Level, seed: number) => {
      seeds.push(seed);
      return seeds.length <= failures
        ? Promise.reject(new GenerationFailedError(level))
        : real(level, seed);
    },
  };
  return { services, seeds };
}

/** The Daily games in the store. */
function dailies(services: ReturnType<typeof createTestServices>) {
  return Object.values(services.games.getState().games).filter((game) => game.isDaily);
}

describe("useDaily", () => {
  it("starts today's Daily from today's seed and opens it", async () => {
    const clock = testClock(NOON);
    const { result, services } = await renderAppHook(() => useDaily(clock.now));
    await act(async () => {
      await expect(result.current.playDaily()).resolves.toBe(true);
    });
    const [game] = dailies(services);
    expect(game?.dailyDate).toBe(DAY);
    expect(game?.seed).toBe(dailySeed(DAY));
    expect(useNavigation.getState().route).toEqual({ name: "game", gameId: game?.id });
  });

  it("falls back to the next seed of the day when today's puzzle cannot be generated", async () => {
    const { services, seeds } = servicesFailingFirst(1);
    const clock = testClock(NOON);
    const { result } = await renderAppHook(() => useDaily(clock.now), {}, services);
    await act(async () => {
      await expect(result.current.playDaily()).resolves.toBe(true);
    });
    expect(seeds).toEqual([dailySeed(DAY, 0), dailySeed(DAY, 1)]);
    expect(dailies(services)[0]?.seed).toBe(dailySeed(DAY, 1));
    expect(result.current.failed).toBe(false);
  });

  it("fails without a game once every seed of the day failed", async () => {
    const { services, seeds } = servicesFailingFirst(DAILY_SEED_ATTEMPTS);
    const clock = testClock(NOON);
    const { result } = await renderAppHook(() => useDaily(clock.now), {}, services);
    await act(async () => {
      await expect(result.current.playDaily()).resolves.toBe(false);
    });
    expect(seeds).toHaveLength(DAILY_SEED_ATTEMPTS);
    expect(dailies(services)).toEqual([]);
    expect(result.current.failed).toBe(true);
    expect(result.current.preparing).toBe(false);
  });

  it("starts the Daily of the day it is tapped, even when the screen was drawn yesterday", async () => {
    const clock = testClock(NOON);
    const { result, services } = await renderAppHook(() => useDaily(clock.now));
    clock.time = NEXT_NOON;
    await act(async () => {
      await result.current.playDaily();
    });
    expect(dailies(services)[0]?.dailyDate).toBe(NEXT_DAY);
    expect(dailies(services)[0]?.seed).toBe(dailySeed(NEXT_DAY));
  });

  it("shows the new day's Daily at local midnight while the screen stays open", async () => {
    const clock = testClock(new Date(2026, 11, 4, 23, 59, 59, 950).getTime());
    const { result } = await renderAppHook(() => useDaily(clock.now));
    expect(result.current.dateKey).toBe(DAY);
    clock.time = new Date(2026, 11, 5, 0, 0, 0, 1).getTime();
    await waitFor(() => expect(result.current.dateKey).toBe(NEXT_DAY));
  });

  it("shows the new day's Daily when the screen becomes visible again", async () => {
    const clock = testClock(NOON);
    const { result } = await renderAppHook(() => useDaily(clock.now));
    clock.time = NEXT_NOON;
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(result.current.dateKey).toBe(NEXT_DAY);
  });
});
