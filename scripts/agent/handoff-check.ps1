param(
  [switch]$AllowDirty
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "../..")).Path
Set-Location -LiteralPath $repoRoot

$requiredFiles = @(
  "AGENTS.md",
  "CLAUDE.md",
  ".ai/tasks/TASK-CLAUDE-AUDIT.md",
  "docs/ai/architecture.md",
  "docs/ai/deployment.md",
  "scripts/agent/verify.ps1"
)

$missing = @(
  $requiredFiles | Where-Object {
    -not (Test-Path -LiteralPath (Join-Path $repoRoot $_))
  }
)
if ($missing.Count -gt 0) {
  throw "Missing handoff files: $($missing -join ', ')"
}

$taskCard = Get-Content -Raw -LiteralPath (
  Join-Path $repoRoot ".ai/tasks/TASK-CLAUDE-AUDIT.md"
)
$requiredSections = @(
  "## Goal",
  "## Non-goals",
  "## Baseline and ownership",
  "## Completion conditions",
  "## Current status",
  "Next single action"
)
$missingSections = @(
  $requiredSections | Where-Object { -not $taskCard.Contains($_) }
)
if ($missingSections.Count -gt 0) {
  throw "Task card is incomplete: $($missingSections -join ', ')"
}

$branch = (& git branch --show-current).Trim()
$head = (& git rev-parse HEAD).Trim()
$status = @(& git status --porcelain)
if ($LASTEXITCODE -ne 0) {
  throw "Unable to inspect Git state"
}
if (-not $AllowDirty -and $status.Count -gt 0) {
  throw "Worktree is dirty. Commit or explicitly run with -AllowDirty."
}

Write-Host "Handoff ready"
Write-Host "Repository: $repoRoot"
Write-Host "Branch: $branch"
Write-Host "HEAD: $head"
Write-Host "Writer: Claude Code (initially read-only audit)"

