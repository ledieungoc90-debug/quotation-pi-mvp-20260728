param(
  [ValidateSet("Quick", "Full")]
  [string]$Mode = "Full"
)

$ErrorActionPreference = "Stop"
$repoRoot = (Resolve-Path (Join-Path $PSScriptRoot "../..")).Path
Set-Location -LiteralPath $repoRoot

$npm = if ($env:OS -eq "Windows_NT") { "npm.cmd" } else { "npm" }

function Invoke-Checked {
  param(
    [Parameter(Mandatory = $true)]
    [string]$Label,
    [Parameter(Mandatory = $true)]
    [string[]]$Arguments
  )

  Write-Host "==> $Label"
  & $npm @Arguments
  if ($LASTEXITCODE -ne 0) {
    throw "$Label failed with exit code $LASTEXITCODE"
  }
}

Invoke-Checked -Label "ESLint" -Arguments @("run", "lint")
Invoke-Checked -Label "TypeScript" -Arguments @("run", "typecheck")
Invoke-Checked -Label "Vitest (serial)" -Arguments @(
  "test",
  "--",
  "--maxWorkers=1"
)

if ($Mode -eq "Full") {
  Invoke-Checked -Label "Next.js production build" -Arguments @("run", "build")
}

Write-Host "Verification completed: $Mode"

