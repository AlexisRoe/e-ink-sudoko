import { describe, expect, it } from "vitest";
import {
  CONTENT_SECURITY_POLICY_DIRECTIVES,
  LEGACY_DOMAIN,
  PRODUCTION_DOMAIN,
} from "@/app/config/deployment.config";
import { parseStaticHeaders } from "@/app/config/static-headers.config";
import headersFile from "../../../public/_headers?raw";
import wranglerFile from "../../../wrangler.jsonc?raw";

const rules = parseStaticHeaders(headersFile);
const headers = new Map(rules.map((rule) => [rule.pattern, rule.headers]));
const allPaths = headers.get("/*");
const wrangler = JSON.parse(wranglerFile) as {
  assets: { directory: string; not_found_handling: string };
  routes: { pattern: string; custom_domain: boolean }[];
  workers_dev: boolean;
  preview_urls: boolean;
};

describe("Cloudflare deployment", () => {
  it("serves the built app from dist with the index page as fallback", () => {
    expect(wrangler.assets).toEqual({
      directory: "./dist",
      not_found_handling: "single-page-application",
    });
  });

  it("is reachable only on its own domain and the legacy domain of already installed games", () => {
    expect(PRODUCTION_DOMAIN).toBe("sudoku.mnrv.cc");
    expect(LEGACY_DOMAIN).toBe("sudoko.mnrv.cc");
    expect(wrangler.routes).toEqual([
      { pattern: PRODUCTION_DOMAIN, custom_domain: true },
      { pattern: LEGACY_DOMAIN, custom_domain: true },
    ]);
    expect(wrangler.workers_dev).toBe(false);
    expect(wrangler.preview_urls).toBe(false);
  });

  it("sends the build's Content Security Policy as a header, plus the frame protection a meta tag cannot set", () => {
    const directives = allPaths?.get("content-security-policy")?.split("; ");
    expect(directives).toEqual([...CONTENT_SECURITY_POLICY_DIRECTIVES, "frame-ancestors 'none'"]);
  });

  it.each([
    ["strict-transport-security", "max-age=63072000; includeSubDomains; preload"],
    ["x-content-type-options", "nosniff"],
    ["referrer-policy", "no-referrer"],
    ["cross-origin-opener-policy", "same-origin"],
    ["cross-origin-resource-policy", "same-origin"],
    [
      "permissions-policy",
      "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()",
    ],
  ])("sends the security header %s on every path", (name, value) => {
    expect(allPaths?.get(name)).toBe(value);
  });

  it.each(["/sw.js", "/index.html"])(
    "revalidates %s on every request so a new release is found on the next launch",
    (path) => {
      expect(headers.get(path)?.get("cache-control")).toBe("no-cache");
    },
  );

  it("lets browsers keep content-hashed build assets for a year without asking again", () => {
    expect(headers.get("/assets/*")?.get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    );
  });
});
