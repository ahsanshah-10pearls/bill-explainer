#!/bin/sh
# Git pre-commit (installed by simple-git-hooks via `npm run prepare` in source/). Runs from the repo root.
set -e
cd "$(git rev-parse --show-toplevel)/source"
npm run typecheck
npm test
if git diff --cached --name-only | grep -q '^output/'; then
  echo "output/ is staged: running check-submission"
  npm run check-submission
fi
