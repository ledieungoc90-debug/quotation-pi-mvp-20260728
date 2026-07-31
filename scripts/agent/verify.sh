#!/usr/bin/env bash

set -euo pipefail

mode="${1:-full}"
case "$mode" in
  quick|Quick)
    mode="quick"
    ;;
  full|Full)
    mode="full"
    ;;
  *)
    echo "Usage: $0 [quick|full]" >&2
    exit 2
    ;;
esac

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$repo_root"

run_step() {
  local label="$1"
  shift
  echo "==> $label"
  "$@"
}

run_step "ESLint" npm run lint
run_step "TypeScript" npm run typecheck
run_step "Vitest (serial)" npm test -- --maxWorkers=1

if [[ "$mode" == "full" ]]; then
  run_step "Next.js production build" npm run build
fi

echo "Verification completed: $mode"
