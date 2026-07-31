#!/usr/bin/env bash

set -euo pipefail

allow_dirty=false
if [[ "${1:-}" == "--allow-dirty" ]]; then
  allow_dirty=true
elif [[ $# -gt 0 ]]; then
  echo "Usage: $0 [--allow-dirty]" >&2
  exit 2
fi

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$repo_root"

required_files=(
  "AGENTS.md"
  "CLAUDE.md"
  ".ai/tasks/TASK-CLAUDE-AUDIT.md"
  "docs/ai/architecture.md"
  "docs/ai/deployment.md"
  "scripts/agent/verify.sh"
)

for required_file in "${required_files[@]}"; do
  if [[ ! -f "$required_file" ]]; then
    echo "Missing handoff file: $required_file" >&2
    exit 1
  fi
done

task_card=".ai/tasks/TASK-CLAUDE-AUDIT.md"
required_sections=(
  "## Goal"
  "## Non-goals"
  "## Baseline and ownership"
  "## Completion conditions"
  "## Current status"
  "Next single action"
)

for required_section in "${required_sections[@]}"; do
  if ! grep -Fq "$required_section" "$task_card"; then
    echo "Task card is incomplete: missing $required_section" >&2
    exit 1
  fi
done

branch="$(git branch --show-current)"
head="$(git rev-parse HEAD)"
status="$(git status --porcelain)"

if [[ "$allow_dirty" == false && -n "$status" ]]; then
  echo "Worktree is dirty. Commit or explicitly run with --allow-dirty." >&2
  exit 1
fi

echo "Handoff ready"
echo "Repository: $repo_root"
echo "Branch: $branch"
echo "HEAD: $head"
echo "Writer: Claude Code (initially read-only audit)"
