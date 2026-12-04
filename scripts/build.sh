#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")/.."
corepack pnpm install --frozen-lockfile
exec corepack pnpm build
