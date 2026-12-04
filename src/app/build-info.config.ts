/**
 * Build metadata shown under Settings › About, so a player (or a bug report) can name the exact
 * build. Resolved once by the Vite and Vitest configs and injected with `define`; the app reads it
 * through `shared/constants/app.constants.ts`.
 */
export interface BuildInfo {
  /** Short commit hash the build was made from, or `UNKNOWN_COMMIT`. */
  commit: string;
  /** When the build ran, Unix ms. */
  builtAt: number;
}

/** Shown instead of a commit hash when the build cannot tell which commit it was made from. */
export const UNKNOWN_COMMIT = "unknown";

/** How many hex digits of the commit hash are shown (git's usual short form). */
export const COMMIT_DISPLAY_LENGTH = 7;

/**
 * Environment variable with the commit a Cloudflare Workers Builds run builds. On `main` this is
 * the merge commit of the pull request.
 *
 * @see https://developers.cloudflare.com/workers/ci-cd/builds/configuration/#environment-variables
 */
export const CI_COMMIT_ENV = "WORKERS_CI_COMMIT_SHA";

const COMMIT_PATTERN = /^[0-9a-f]{7,40}$/;

/** What {@link resolveBuildInfo} reads its values from; injected so it stays testable. */
export interface BuildInfoSources {
  /** The build's environment variables (`process.env`). */
  env: Readonly<Record<string, string | undefined>>;
  /** Returns the full hash of the checked-out commit; may throw when git is unavailable. */
  readGitHead: () => string;
  /** `Date.now()` at build time. */
  now: number;
}

function validCommit(value: string | undefined): string | null {
  const trimmed = value?.trim() ?? "";
  return COMMIT_PATTERN.test(trimmed) ? trimmed.slice(0, COMMIT_DISPLAY_LENGTH) : null;
}

function gitCommit(readGitHead: () => string): string | null {
  try {
    return validCommit(readGitHead());
  } catch {
    return null;
  }
}

/**
 * Determines the commit and time of the current build: the CI commit (`WORKERS_CI_COMMIT_SHA`) if
 * set, else the local git `HEAD`, else `UNKNOWN_COMMIT`. Only lowercase hex hashes of 7–40
 * characters are accepted, so nothing else from the environment ever reaches the bundle.
 *
 * @example
 * const info = resolveBuildInfo({
 *   env: process.env,
 *   readGitHead: () => execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }),
 *   now: Date.now(),
 * });
 */
export function resolveBuildInfo({ env, readGitHead, now }: BuildInfoSources): BuildInfo {
  const commit = validCommit(env[CI_COMMIT_ENV]) ?? gitCommit(readGitHead) ?? UNKNOWN_COMMIT;
  return { commit, builtAt: now };
}
