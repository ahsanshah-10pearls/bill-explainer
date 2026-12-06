#!/bin/sh
# Git pre-commit (installed by simple-git-hooks via `npm run prepare` in source/). Runs from the repo root.
set -e
cd "$(git rev-parse --show-toplevel)/source"
STAGED_OUTPUT=$(git diff --cached --name-only | grep '^output/' || true)
# Tests create throwaway git repos; never let them inherit this commit's index or git dir.
unset GIT_INDEX_FILE GIT_DIR GIT_WORK_TREE GIT_PREFIX GIT_OBJECT_DIRECTORY GIT_ALTERNATE_OBJECT_DIRECTORIES
npm run typecheck
npm test
if [ -n "$STAGED_OUTPUT" ]; then
  echo "output/ is staged: running check-submission"
  npm run check-submission
fi
