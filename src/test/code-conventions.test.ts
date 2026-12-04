import { parseSync } from "rolldown/utils";
import { describe, expect, it } from "vitest";

/*
 * Guards the code conventions of ADR 0006 (docs/decisions/0006-code-structure-and-documentation.md):
 * files sit in their domain's kind folder, tests sit next to the code they test, views and components
 * reach business logic only through hooks, and every type and property carries a JSDoc comment.
 */

/** Every TypeScript file of `src/` with its content, keyed `/src/<path>`; read at test time by Vite. */
const SOURCES: Readonly<Record<string, string>> = import.meta.glob(
  ["/src/**/*.{ts,tsx}", "!/src/**/*.d.ts"],
  { query: "?raw", import: "default", eager: true },
);

/** A file of `src/`, relative to it with `/` separators, e.g. `game/hooks/use-game.hook.ts`. */
type SourcePath = string;

/** The folder a file with a role suffix has to live in; `null` means the domain root. */
const ROLE_FOLDERS: ReadonlyArray<readonly [suffix: RegExp, folder: string | null]> = [
  [/\.hook\.tsx?$/, "hooks"],
  [/\.service\.ts$/, "services"],
  [/\.types\.ts$/, "types"],
  [/\.constants\.ts$/, "constants"],
  [/\.utils\.tsx?$/, "utils"],
  [/\.schema\.ts$/, "schema"],
  [/\.store\.ts$/, "store"],
  [/\.context\.ts$/, "store"],
  [/\.errors\.ts$/, "errors"],
  [/\.fixtures\.ts$/, "fixtures"],
  [/\.config\.ts$/, "config"],
  [/\.client\.ts$/, "clients"],
  [/\.worker\.ts$/, "workers"],
  [/\.view\.tsx$/, null],
];

/** Module kinds that hold business logic or state; views and components reach them through hooks. */
const LOGIC_IMPORT = /\.(service|store|context|schema|client|worker)"/;

/** The composition root: wires the stores into React context and stays at the root of `app/`. */
const COMPOSITION_ROOT = "app/app.component.tsx";

/** Shared test helpers, exempt from the placement rules. */
const TEST_HELPERS = "test/";

function listSources(): SourcePath[] {
  return Object.keys(SOURCES).map((key) => key.slice("/src/".length));
}

function contentOf(path: SourcePath): string {
  return SOURCES[`/src/${path}`] ?? "";
}

function basename(path: string): string {
  return path.slice(path.lastIndexOf("/") + 1);
}

function dirname(path: string): string {
  return path.slice(0, Math.max(0, path.lastIndexOf("/")));
}

function isTest(path: SourcePath): boolean {
  return /\.test\.tsx?$/.test(path);
}

function codeFiles(): SourcePath[] {
  return listSources().filter((path) => !isTest(path) && !path.startsWith(TEST_HELPERS));
}

/**
 * Where a file breaks the folder rules, or `null` when it is placed correctly. Components live in
 * `components/<name>/` (or `ui/candidates/<name>/`), views at the root of their domain.
 */
function placementError(path: SourcePath): string | null {
  if (path === COMPOSITION_ROOT) return null;
  const parts = path.split("/");
  const parent = parts.at(-2);
  const file = basename(path);

  if (/\.component\.tsx$/.test(file)) {
    const name = file.replace(/\.component\.tsx$/, "");
    const kind = parts.at(-3);
    return parent === name && (kind === "components" || kind === "candidates")
      ? null
      : `${path}: components belong in components/${name}/`;
  }

  for (const [suffix, folder] of ROLE_FOLDERS) {
    if (!suffix.test(file)) continue;
    if (folder === null)
      return parts.length === 2 ? null : `${path}: views belong at the domain root`;
    return parent === folder ? null : `${path}: belongs in a ${folder}/ folder`;
  }

  return null;
}

/** Where a test file has no source file next to it; integration tests sit at the domain root. */
function orphanTestError(path: SourcePath, all: ReadonlySet<SourcePath>): string | null {
  if (path.startsWith(TEST_HELPERS)) return null;
  if (/\.integration\.test\.ts$/.test(path)) {
    return path.split("/").length === 2 || dirname(path).endsWith("/store")
      ? null
      : `${path}: integration tests belong at the domain root or next to the store they cover`;
  }
  const source = path.replace(/\.test\.(tsx?)$/, ".$1");
  const candidates = [source, source.replace(/\.ts$/, ".tsx"), source.replace(/\.tsx$/, ".ts")];
  return candidates.some((candidate) => all.has(candidate))
    ? null
    : `${path}: no source file next to it`;
}

/** Imports of logic modules from a view or component file. */
function logicImportErrors(path: SourcePath, code: string): string[] {
  if (path === COMPOSITION_ROOT || !/\.(view|component)\.tsx$/.test(path)) return [];
  return code
    .split("\n")
    .filter((line) => line.startsWith("import") && LOGIC_IMPORT.test(line))
    .map((line) => `${path}: imports logic directly (${line.trim()}); go through a hook`);
}

/** A node of the oxc ESTree-compatible AST, as far as these checks need it. */
interface AstNode {
  /** Node kind, e.g. `TSInterfaceDeclaration`. */
  type: string;
  /** Offset of the node's first character in the source. */
  start: number;
  /** Any further fields: child nodes, arrays of them, or plain values. */
  [field: string]: unknown;
}

function isNode(value: unknown): value is AstNode {
  return typeof value === "object" && value !== null && typeof (value as AstNode).type === "string";
}

function children(node: AstNode): AstNode[] {
  return Object.values(node).flatMap((value) =>
    Array.isArray(value) ? value.filter(isNode) : isNode(value) ? [value] : [],
  );
}

const MEMBER_TYPES = new Set(["TSPropertySignature", "TSMethodSignature", "TSIndexSignature"]);

/**
 * Names of the types, interfaces and members in `code` without a JSDoc comment (`/** … *\/` right
 * before them, or before their `export`). Members are checked inside every interface and type alias,
 * including object types nested in unions and intersections.
 */
function undocumented(file: string, code: string): string[] {
  const { program, comments } = parseSync(file, code, { lang: file.endsWith("x") ? "tsx" : "ts" });
  const docEnds = new Set(
    comments
      .filter((comment) => comment.type === "Block" && comment.value.startsWith("*"))
      .map((comment) => comment.end),
  );
  const hasDoc = (start: number) => {
    let end = start;
    while (end > 0 && /\s/.test(code[end - 1] ?? "")) end -= 1;
    return docEnds.has(end);
  };
  const line = (start: number) => code.slice(0, start).split("\n").length;
  const missing: string[] = [];

  const visitMembers = (node: AstNode, owner: string) => {
    for (const child of children(node)) {
      // Object types in type arguments (`Extract<T, { ok: true }>`) select, they declare nothing.
      if (child.type === "TSTypeParameterInstantiation") continue;
      if (MEMBER_TYPES.has(child.type)) {
        const key = child.key as { name?: string; value?: string } | undefined;
        const name = key?.name ?? key?.value ?? "[index]";
        if (!hasDoc(child.start)) missing.push(`${file}:${line(child.start)} ${owner}.${name}`);
      }
      visitMembers(child, owner);
    }
  };

  const visit = (node: AstNode, exportStart: number | null) => {
    if (node.type === "TSInterfaceDeclaration" || node.type === "TSTypeAliasDeclaration") {
      const name = (node.id as { name: string }).name;
      if (!hasDoc(exportStart ?? node.start)) missing.push(`${file}:${line(node.start)} ${name}`);
      visitMembers(node, name);
      return;
    }
    const isExport = node.type === "ExportNamedDeclaration";
    for (const child of children(node)) visit(child, isExport ? node.start : null);
  };

  visit(program as unknown as AstNode, null);
  return missing;
}

describe("code conventions (ADR 0006)", () => {
  describe("the checks themselves", () => {
    it("reports a type, an interface and a property without JSDoc", () => {
      const code = [
        "/** Documented. */",
        "export interface A {",
        "  /** Documented. */",
        "  a: number;",
        "  b: string;",
        "}",
        "interface B { c: number }",
        "/** Documented. */",
        "export type C = { ok: true } | { /** Documented. */ ok: false; reason: string };",
        "/** Documented. */",
        "type D = Extract<C, { ok: true }>;",
      ].join("\n");

      expect(undocumented("x.ts", code)).toEqual([
        "x.ts:5 A.b",
        "x.ts:7 B",
        "x.ts:7 B.c",
        "x.ts:9 C.ok",
        "x.ts:9 C.reason",
      ]);
    });

    it("accepts a line comment as no JSDoc", () => {
      expect(undocumented("x.ts", "// not JSDoc\ntype A = number;")).toEqual(["x.ts:2 A"]);
    });

    it.each([
      ["game/use-game.hook.ts", "game/use-game.hook.ts: belongs in a hooks/ folder"],
      ["game/game.service.ts", "game/game.service.ts: belongs in a services/ folder"],
      ["game/game.types.ts", "game/game.types.ts: belongs in a types/ folder"],
      [
        "game/finish-panel.component.tsx",
        "game/finish-panel.component.tsx: components belong in components/finish-panel/",
      ],
      [
        "game/components/menu.component.tsx",
        "game/components/menu.component.tsx: components belong in components/menu/",
      ],
      ["game/views/game.view.tsx", "game/views/game.view.tsx: views belong at the domain root"],
    ])("rejects %s outside its folder", (path, error) => {
      expect(placementError(path)).toBe(error);
    });

    it.each([
      "game/hooks/use-game.hook.ts",
      "game/components/finish-panel/finish-panel.component.tsx",
      "ui/candidates/number-pad/number-pad.component.tsx",
      "game/game.view.tsx",
      "app/main.tsx",
    ])("accepts %s", (path) => {
      expect(placementError(path)).toBeNull();
    });

    it("reports a test without a source file next to it", () => {
      const all = new Set(["game/services/game.service.ts"]);
      expect(orphanTestError("game/game.service.test.ts", all)).toBe(
        "game/game.service.test.ts: no source file next to it",
      );
      expect(orphanTestError("game/services/game.service.test.ts", all)).toBeNull();
    });

    it("reports a view importing a service or store", () => {
      const code = 'import { abandonGame } from "@/game/services/game.service";\n';
      expect(logicImportErrors("game/game.view.tsx", code)).toHaveLength(1);
      expect(logicImportErrors("game/hooks/use-game.hook.ts", code)).toEqual([]);
    });
  });

  describe("the source tree", () => {
    const files = codeFiles();

    it("finds the source files", () => {
      expect(files.length).toBeGreaterThan(50);
    });

    it("keeps every file in the folder of its kind", () => {
      expect(files.map(placementError).filter(Boolean)).toEqual([]);
    });

    it("keeps every test next to the code it tests", () => {
      const all = new Set(listSources());
      const errors = [...all].filter(isTest).map((path) => orphanTestError(path, all));
      expect(errors.filter(Boolean)).toEqual([]);
    });

    it("lets views and components reach business logic only through hooks", () => {
      const errors = files.flatMap((path) => logicImportErrors(path, contentOf(path)));
      expect(errors).toEqual([]);
    });

    it("documents every type, interface and property with JSDoc", () => {
      const errors = files.flatMap((path) => undocumented(path, contentOf(path)));
      expect(errors).toEqual([]);
    });
  });
});
