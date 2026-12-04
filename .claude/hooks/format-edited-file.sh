#!/bin/sh
# Claude Code PostToolUse hook: formats the file that was just edited or written, so formatting problems never
# reach a commit. It never blocks the edit and stays silent; `just check` / `npm run check` still verifies.
# The tool input arrives as JSON on stdin; the path is only ever passed as a single quoted argument.

file=$(python3 -c 'import json, sys; print(json.load(sys.stdin).get("tool_input", {}).get("file_path", ""))' 2>/dev/null) || exit 0
[ -n "$file" ] && [ -f "$file" ] || exit 0

case "$file" in
  *.py) uv run --quiet ruff format --quiet -- "$file" >/dev/null 2>&1 ;;
  *.ts | *.tsx | *.js | *.jsx | *.mjs | *.cjs | *.json | *.jsonc | *.css)
    npx --no -- biome format --write -- "$file" >/dev/null 2>&1 ;;
  *.rs) cargo fmt -- "$file" >/dev/null 2>&1 ;;
esac
exit 0
