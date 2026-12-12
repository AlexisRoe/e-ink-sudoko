import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath, URL } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { VitePWA } from "vite-plugin-pwa";
import { resolveBuildInfo } from "./src/app/config/build-info.config.ts";
import { CONTENT_SECURITY_POLICY_DIRECTIVES } from "./src/app/config/deployment.config.ts";
import { headersForPath, parseStaticHeaders } from "./src/app/config/static-headers.config.ts";

/** Content Security Policy of the production build; see `src/app/config/deployment.config.ts`. */
const CONTENT_SECURITY_POLICY = CONTENT_SECURITY_POLICY_DIRECTIVES.join("; ");

/** Adds the CSP meta tag to `index.html` in production builds only. */
function contentSecurityPolicy(): Plugin {
  return {
    name: "sudoblo:content-security-policy",
    apply: "build",
    transformIndexHtml: () => [
      {
        tag: "meta",
        attrs: { "http-equiv": "Content-Security-Policy", content: CONTENT_SECURITY_POLICY },
        injectTo: "head-prepend",
      },
    ],
  };
}

/**
 * Makes `vite preview` (and so the end-to-end tests) send the headers of `public/_headers`, like
 * Cloudflare does in production, so header-only breakage of the service worker or the CSP shows up
 * locally. The file is read once when the preview server starts.
 */
function productionHeaders(): Plugin {
  return {
    name: "sudoblo:production-headers",
    configurePreviewServer(server) {
      const rules = parseStaticHeaders(
        readFileSync(new URL("./public/_headers", import.meta.url), "utf8"),
      );
      server.middlewares.use((request, response, next) => {
        const path = new URL(request.url ?? "/", "http://localhost").pathname;
        for (const [name, value] of headersForPath(rules, path)) response.setHeader(name, value);
        next();
      });
    },
  };
}

const { version } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
) as {
  version: string;
};

// `execFileSync` runs git directly, without a shell; the result is validated by resolveBuildInfo.
const buildInfo = resolveBuildInfo({
  env: process.env,
  readGitHead: () =>
    execFileSync("git", ["rev-parse", "HEAD"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }),
  now: Date.now(),
});

export default defineConfig({
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_COMMIT__: JSON.stringify(buildInfo.commit),
    __APP_BUILD_TIME__: JSON.stringify(buildInfo.builtAt),
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  worker: { format: "es" },
  plugins: [
    react(),
    contentSecurityPolicy(),
    productionHeaders(),
    VitePWA({
      // The app registers the worker itself (src/app/sw-registration.ts) and never asks it to
      // take over: a new version waits until every window is closed and runs on the next launch,
      // so a game is never reloaded mid-play. See docs/decisions/0002-pwa-update-strategy.md.
      registerType: "prompt",
      injectRegister: false,
      strategies: "generateSW",
      filename: "sw.js",
      includeAssets: ["favicon.ico", "icons/*.png"],
      manifest: {
        name: "Sudoblo",
        short_name: "Sudoblo",
        description: "Sudoku for e-ink screens. Offline, private, distraction-free.",
        lang: "en",
        display: "standalone",
        orientation: "portrait",
        start_url: "/",
        scope: "/",
        theme_color: "#FFFFFF",
        background_color: "#FFFFFF",
        icons: [
          { src: "/icons/icon-72x72.png", sizes: "72x72", type: "image/png" },
          { src: "/icons/icon-96x96.png", sizes: "96x96", type: "image/png" },
          { src: "/icons/icon-128x128.png", sizes: "128x128", type: "image/png" },
          { src: "/icons/icon-144x144.png", sizes: "144x144", type: "image/png" },
          { src: "/icons/icon-152x152.png", sizes: "152x152", type: "image/png" },
          { src: "/icons/icon-192x192.png", sizes: "192x192", type: "image/png" },
          { src: "/icons/icon-384x384.png", sizes: "384x384", type: "image/png" },
          { src: "/icons/icon-512x512.png", sizes: "512x512", type: "image/png" },
          {
            src: "/icons/icon-192x192-maskable.png",
            sizes: "192x192",
            type: "image/png",
            purpose: "maskable",
          },
          {
            src: "/icons/icon-512x512-maskable.png",
            sizes: "512x512",
            type: "image/png",
            purpose: "maskable",
          },
        ],
      },
      workbox: {
        globPatterns: ["**/*.{js,css,html,ico,png,ttf,webmanifest}"],
        // The UI library ships italic fonts (~1.1 MB) that the app never uses; precaching them would
        // only lengthen the first install and every font update.
        globIgnores: ["**/*-Italic-*.ttf"],
        navigateFallback: "/index.html",
        skipWaiting: false,
        clientsClaim: false,
        cleanupOutdatedCaches: true,
        runtimeCaching: [],
        maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
        // Production sends the CSP with `require-trusted-types-for 'script'` on /sw.js too, which
        // blocks the `importScripts()` of a separate Workbox file: the worker would install
        // without a precache and the app would need the network to start (issue #59).
        inlineWorkboxRuntime: true,
      },
    }),
  ],
});
