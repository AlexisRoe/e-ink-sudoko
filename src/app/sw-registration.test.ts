import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SERVICE_WORKER_UPDATE_INTERVAL_MS } from "@/app/config/pwa.config";
import { registerServiceWorker, SERVICE_WORKER_URL } from "@/app/sw-registration";

/** A registration whose update check can be observed and made to fail. */
function fakeRegistration(update = vi.fn(async () => undefined)) {
  return { update, waiting: null } as unknown as ServiceWorkerRegistration & {
    update: typeof update;
  };
}

describe("registerServiceWorker", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("registers the generated service worker for the whole app", async () => {
    const register = vi.fn(async () => fakeRegistration());
    vi.stubGlobal("navigator", { serviceWorker: { register } });
    await registerServiceWorker(true);
    expect(register).toHaveBeenCalledWith(SERVICE_WORKER_URL, { scope: "/" });
  });

  it("never asks a waiting update to take over, so a running game is not reloaded", async () => {
    const postMessage = vi.fn();
    const registration = { ...fakeRegistration(), waiting: { postMessage } };
    vi.stubGlobal("navigator", {
      onLine: true,
      serviceWorker: { register: async () => registration },
    });
    await registerServiceWorker(true);
    vi.advanceTimersByTime(SERVICE_WORKER_UPDATE_INTERVAL_MS * 3);
    expect(postMessage).not.toHaveBeenCalled();
  });

  it("looks for a new version periodically while the app stays open", async () => {
    const registration = fakeRegistration();
    vi.stubGlobal("navigator", {
      onLine: true,
      serviceWorker: { register: async () => registration },
    });
    await registerServiceWorker(true);
    expect(registration.update).not.toHaveBeenCalled();
    vi.advanceTimersByTime(SERVICE_WORKER_UPDATE_INTERVAL_MS - 1);
    expect(registration.update).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(registration.update).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(SERVICE_WORKER_UPDATE_INTERVAL_MS);
    expect(registration.update).toHaveBeenCalledTimes(2);
  });

  it("skips the check while offline and keeps the installed version", async () => {
    const registration = fakeRegistration();
    vi.stubGlobal("navigator", {
      onLine: false,
      serviceWorker: { register: async () => registration },
    });
    await registerServiceWorker(true);
    vi.advanceTimersByTime(SERVICE_WORKER_UPDATE_INTERVAL_MS * 2);
    expect(registration.update).not.toHaveBeenCalled();
  });

  it("looks for a new version as soon as the connection comes back", async () => {
    const registration = fakeRegistration();
    const navigatorStub = {
      onLine: false,
      serviceWorker: { register: async () => registration },
    };
    vi.stubGlobal("navigator", navigatorStub);
    await registerServiceWorker(true);
    navigatorStub.onLine = true;
    window.dispatchEvent(new Event("online"));
    expect(registration.update).toHaveBeenCalledTimes(1);
  });

  it("does not throw when an update check fails, and checks again next time", async () => {
    const registration = fakeRegistration(vi.fn(async () => Promise.reject(new Error("offline"))));
    vi.stubGlobal("navigator", {
      onLine: true,
      serviceWorker: { register: async () => registration },
    });
    await registerServiceWorker(true);
    vi.advanceTimersByTime(SERVICE_WORKER_UPDATE_INTERVAL_MS * 2);
    await Promise.resolve();
    expect(registration.update).toHaveBeenCalledTimes(2);
  });

  it("does nothing in development or without service worker support", async () => {
    const register = vi.fn();
    vi.stubGlobal("navigator", { serviceWorker: { register } });
    expect(await registerServiceWorker(false)).toBeNull();
    vi.stubGlobal("navigator", {});
    expect(await registerServiceWorker(true)).toBeNull();
    expect(register).not.toHaveBeenCalled();
  });

  it("does not throw when registration fails, and schedules no update checks", async () => {
    vi.stubGlobal("navigator", {
      serviceWorker: { register: async () => Promise.reject(new Error("SecurityError")) },
    });
    await expect(registerServiceWorker(true)).resolves.toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });
});
