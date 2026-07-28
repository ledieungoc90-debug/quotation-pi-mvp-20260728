param([string]$Destination)
$ErrorActionPreference = 'Stop'
if ($Destination) { npm.cmd exec tsx scripts/backup.ts -- $Destination } else { npm.cmd exec tsx scripts/backup.ts }
