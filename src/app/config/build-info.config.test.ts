import { describe, expect, it } from "vitest";
import { resolveBuildInfo, UNKNOWN_COMMIT } from "@/app/config/build-info.config";

const SHA = "0123456789abcdef0123456789abcdef01234567";
const BUILT_AT = 1_780_000_000_000;
const noGit = () => {
  throw new Error("git: command not found");
};

describe("resolveBuildInfo", () => {
  it("prefers the commit of the CI build (Cloudflare Workers Builds), shortened", () => {
    const info = resolveBuildInfo({
      env: { WORKERS_CI_COMMIT_SHA: SHA },
      readGitHead: () => "ffffffffffffffffffffffffffffffffffffffff",
      now: BUILT_AT,
    });
    expect(info).toEqual({ commit: "0123456", builtAt: BUILT_AT });
  });

  it("falls back to the checked-out git commit for local builds", () => {
    const info = resolveBuildInfo({ env: {}, readGitHead: () => `${SHA}\n`, now: BUILT_AT });
    expect(info.commit).toBe("0123456");
  });

  it("uses the git commit when the CI value is empty", () => {
    const info = resolveBuildInfo({
      env: { WORKERS_CI_COMMIT_SHA: "" },
      readGitHead: () => SHA,
      now: BUILT_AT,
    });
    expect(info.commit).toBe("0123456");
  });

  it("reports an unknown commit when neither CI nor git provides one", () => {
    expect(resolveBuildInfo({ env: {}, readGitHead: noGit, now: BUILT_AT }).commit).toBe(
      UNKNOWN_COMMIT,
    );
  });

  it.each([
    ["too short", "abc12"],
    ["upper case", SHA.toUpperCase()],
    ["too long", `${SHA}0`],
    ["html", "<script>alert(1)</script>"],
    ["shell", "0123456; rm -rf /"],
    ["unicode", "０１２３４５６"],
  ])("rejects a malformed commit (%s) instead of showing it", (_name, value) => {
    const info = resolveBuildInfo({
      env: { WORKERS_CI_COMMIT_SHA: value },
      readGitHead: () => value,
      now: BUILT_AT,
    });
    expect(info.commit).toBe(UNKNOWN_COMMIT);
  });

  it("keeps a valid git commit when the CI value is malformed", () => {
    const info = resolveBuildInfo({
      env: { WORKERS_CI_COMMIT_SHA: "not-a-sha" },
      readGitHead: () => SHA,
      now: BUILT_AT,
    });
    expect(info.commit).toBe("0123456");
  });
});
