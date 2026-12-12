/**
 * How often a running app asks the server for a new version, in milliseconds. The browser only
 * checks on its own when a page is opened, and an installed app on an e-ink reader can stay open for
 * days. A found version downloads in the background and runs on the next launch; offline, the check
 * is skipped and the installed version keeps working.
 */
export const SERVICE_WORKER_UPDATE_INTERVAL_MS = 60 * 60 * 1000;
