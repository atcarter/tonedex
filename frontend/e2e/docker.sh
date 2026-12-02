#!/usr/bin/env bash
# Runs Playwright in its official Linux image, where CI runs it and the
# screenshot baselines are rendered. Arguments go to `playwright test`:
#   e2e/docker.sh                      # the whole suite
#   e2e/docker.sh --update-snapshots   # rewrite the screenshot baselines
set -euo pipefail
cd "$(dirname "$0")/.."

# The image must match the installed Playwright, or its browsers are missing
version=$(node -p 'require("./package-lock.json").packages["node_modules/@playwright/test"].version')

# amd64 even on Apple silicon, so renders match CI's; node_modules stays in the
# container because the host's native binaries won't run on Linux
emulated=$([ "$(uname -m)" = x86_64 ] || echo 1)
exec docker run --rm --platform linux/amd64 --ipc=host \
  -v "$PWD":/work -v /work/node_modules -w /work \
  -e CI -e E2E_EMULATED="$emulated" \
  -e VITE_GOOGLE_CLIENT_ID=placeholder -e VITE_API_URL=http://localhost:3000 \
  "mcr.microsoft.com/playwright:v${version}-noble" \
  sh -c 'npm ci --no-audit --no-fund && npx playwright test "$@"' playwright "$@"
