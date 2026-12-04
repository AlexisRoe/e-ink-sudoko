import { afterEach, describe, expect, it, vi } from "vitest";
import { registerServiceWorker, SERVICE_WORKER_URL } from "@/app/sw-registration";

describe("registerServiceWorker", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("registers the generated service worker for the whole app", async () => {
    const register = vi.fn(async () => ({}) as ServiceWorkerRegistration);
    vi.stubGlobal("navigator", { serviceWorker: { register } });
    await registerServiceWorker(true);
    expect(register).toHaveBeenCalledWith(SERVICE_WORKER_URL, { scope: "/" });
  });

  it("never asks a waiting update to take over, so a running game is not reloaded", async () => {
    const postMessage = vi.fn();
    const registration = { waiting: { postMessage } } as unknown as ServiceWorkerRegistration;
    vi.stubGlobal("navigator", { serviceWorker: { register: async () => registration } });
    await registerServiceWorker(true);
    expect(postMessage).not.toHaveBeenCalled();
  });

  it("does nothing in development or without service worker support", async () => {
    const register = vi.fn();
    vi.stubGlobal("navigator", { serviceWorker: { register } });
    expect(await registerServiceWorker(false)).toBeNull();
    vi.stubGlobal("navigator", {});
    expect(await registerServiceWorker(true)).toBeNull();
    expect(register).not.toHaveBeenCalled();
  });

  it("does not throw when registration fails", async () => {
    vi.stubGlobal("navigator", {
      serviceWorker: { register: async () => Promise.reject(new Error("SecurityError")) },
    });
    await expect(registerServiceWorker(true)).resolves.toBeNull();
  });
});
