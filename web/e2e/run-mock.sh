#!/usr/bin/env bash
# Mock end-to-end: builds the app, starts it against the stand-in API, runs the browser flow, cleans up.
set -euo pipefail
cd "$(dirname "$0")/.."
APP_PORT=${APP_PORT:-4051}; MOCK_PORT=${MOCK_PORT:-4042}
export NEXT_PUBLIC_API_URL="http://localhost:${MOCK_PORT}" NEXT_DIST_DIR=.next-e2e E2E_BASE="http://localhost:${APP_PORT}" MOCK_PORT
# `next build` rewrites these two generated files to point at the temp build folder; put them back.
KEEP=$(mktemp -d); cp next-env.d.ts tsconfig.json "$KEEP/"
cleanup() {
  kill ${MOCK_PID:-} ${APP_PID:-} 2>/dev/null || true
  rm -rf .next-e2e
  cp "$KEEP/next-env.d.ts" "$KEEP/tsconfig.json" . ; rm -rf "$KEEP"
}
trap cleanup EXIT
if curl -s -o /dev/null "http://localhost:${APP_PORT}/"; then echo "Port ${APP_PORT} is already in use; stop that server first." >&2; exit 1; fi
node e2e/mock-api.mjs & MOCK_PID=$!
pnpm exec next build >/dev/null
# Started with node directly: killing a `pnpm exec` wrapper leaves the real server running on the port.
node node_modules/next/dist/bin/next start -p "$APP_PORT" >/dev/null 2>&1 & APP_PID=$!
for _ in $(seq 1 40); do curl -s -o /dev/null "http://localhost:${APP_PORT}/sign-in" && break; sleep 1; done
node e2e/mock-flow.mjs
