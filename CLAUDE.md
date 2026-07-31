@AGENTS.md

# Claude Code adapter

- Start every non-trivial task in Plan mode and inspect the active task card
  before editing.
- On initial handoff, remain read-only until the user approves the proposed
  task breakdown.
- Run `scripts/agent/handoff-check.ps1` on Windows or
  `scripts/agent/handoff-check.sh` on macOS/Linux before accepting write
  ownership.
- Run `scripts/agent/verify.ps1` on Windows or `scripts/agent/verify.sh` on
  macOS/Linux before claiming implementation completion.
- Do not deploy, modify Feishu, migrate production data, merge the PR, or reveal
  secrets without explicit approval for that exact action.

