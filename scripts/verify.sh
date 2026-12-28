#!/usr/bin/env bash
set -euo pipefail
npm run typecheck
npm run lint
node --test tests/*.test.mjs
npm run build
