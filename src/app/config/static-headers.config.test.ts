import { describe, expect, it } from "vitest";
import { headersForPath, parseStaticHeaders } from "@/app/config/static-headers.config";

const FILE = `/*
  Content-Security-Policy: default-src 'self'
  X-Content-Type-Options: nosniff

# immutable build output
/assets/*
  Cache-Control: public, max-age=31536000, immutable

/sw.js
  Cache-Control: no-cache
`;

describe("parseStaticHeaders", () => {
  it("reads every rule with its headers, names lowercased", () => {
    const rules = parseStaticHeaders(FILE);
    expect(rules.map((rule) => rule.pattern)).toEqual(["/*", "/assets/*", "/sw.js"]);
    expect(rules[0]?.headers.get("content-security-policy")).toBe("default-src 'self'");
    expect(rules[2]?.headers.get("cache-control")).toBe("no-cache");
  });

  it("keeps colons inside a value", () => {
    const [rule] = parseStaticHeaders("/*\n  Link: <https://a.example/x>; rel=preload\n");
    expect(rule?.headers.get("link")).toBe("<https://a.example/x>; rel=preload");
  });

  it("accepts Windows line endings", () => {
    const [rule] = parseStaticHeaders("/sw.js\r\n  Cache-Control: no-cache\r\n");
    expect(rule?.headers.get("cache-control")).toBe("no-cache");
  });

  it.each([
    ["an empty file", ""],
    ["only comments and blank lines", "# nothing\n\n   \n"],
    ["a header line before any rule", "  Cache-Control: no-cache\n"],
  ])("returns no rules for %s", (_name, text) => {
    expect(parseStaticHeaders(text)).toEqual([]);
  });

  it("ignores indented lines without a header name", () => {
    const [rule] = parseStaticHeaders("/*\n  no colon here\n  : empty name\n  X-A: 1\n");
    expect([...(rule?.headers ?? [])]).toEqual([["x-a", "1"]]);
  });
});

describe("headersForPath", () => {
  const rules = parseStaticHeaders(FILE);

  it("applies the catch-all and the exact rule to the service worker", () => {
    const headers = headersForPath(rules, "/sw.js");
    expect(headers.get("content-security-policy")).toBe("default-src 'self'");
    expect(headers.get("cache-control")).toBe("no-cache");
  });

  it("applies a splat rule to the paths below it only", () => {
    expect(headersForPath(rules, "/assets/index-abc.js").get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    );
    expect(headersForPath(rules, "/assetsx.js").has("cache-control")).toBe(false);
    expect(headersForPath(rules, "/").has("cache-control")).toBe(false);
  });

  it("joins the values of a header set by several matching rules, like Cloudflare", () => {
    const joined = parseStaticHeaders("/*\n  X-A: 1\n/a\n  X-A: 2\n");
    expect(headersForPath(joined, "/a").get("x-a")).toBe("1, 2");
  });

  it.each([
    ["/a/*/c", "/a/b/c", true],
    ["/a/*/c", "/a/b/d", false],
    ["/*.js", "/sw.js", true],
    ["/*.js", "/sw.css", false],
    ["/a*a", "/a", false],
  ])("matches pattern %s against %s: %s", (pattern, path, expected) => {
    const single = [{ pattern, headers: new Map([["x", "1"]]) }];
    expect(headersForPath(single, path).has("x")).toBe(expected);
  });

  it("returns no headers when nothing matches", () => {
    expect(headersForPath([], "/sw.js").size).toBe(0);
  });
});
