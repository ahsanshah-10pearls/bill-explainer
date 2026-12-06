#!/bin/sh
# Claude Code PostToolUse hook (Edit|Write|MultiEdit): typecheck the workspace of the edited TS file.
# Reads the hook JSON on stdin. Exit 2 + stderr = errors shown to Claude; exit 0 otherwise.
INPUT=$(cat)
FILE=$(printf '%s' "$INPUT" | node -e 'let s="";process.stdin.on("data",c=>s+=c).on("end",()=>{try{const j=JSON.parse(s);process.stdout.write((j.tool_input&&j.tool_input.file_path)||"")}catch{}})' 2>/dev/null)
[ -n "$FILE" ] || exit 0
case "$FILE" in *.ts|*.tsx|*.mts|*.cts) ;; *) exit 0 ;; esac
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
SRC="$ROOT/source"
case "$FILE" in "$SRC"/*) ;; *) exit 0 ;; esac
REL=${FILE#"$SRC"/}
case "$REL" in
  packages/*/*|apps/*/*) WS=$(printf '%s' "$REL" | cut -d/ -f1-2) ;;
  *) exit 0 ;;
esac
[ -f "$SRC/$WS/tsconfig.json" ] || exit 0
if [ ! -d "$SRC/node_modules" ]; then
  echo "typecheck-edited: source/node_modules missing, skipping typecheck (run npm ci in source/)" >&2
  exit 0
fi
cd "$SRC" || exit 0
OUT=$(npx --no-install tsc --noEmit -p "$WS/tsconfig.json" 2>&1)
if [ $? -ne 0 ]; then
  printf 'tsc errors in %s:\n%s\n' "$WS" "$OUT" >&2
  exit 2
fi
exit 0
