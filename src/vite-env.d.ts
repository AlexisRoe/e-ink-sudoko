/// <reference types="vite/client" />

/** App version from package.json, injected at build time by Vite's `define`. */
declare const __APP_VERSION__: string;

/** Short commit hash of the build (or "unknown"), injected at build time; see `app/build-info.config.ts`. */
declare const __APP_COMMIT__: string;

/** Build time in Unix ms, injected at build time; see `app/build-info.config.ts`. */
declare const __APP_BUILD_TIME__: number;
