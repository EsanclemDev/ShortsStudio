# Sincroniza métricas de YouTube/Instagram/TikTok en modo headless (SHORTS_HEADLESS_SYNC=1). No publica. No gasta créditos de IA ni de voz.
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
Set-Location $root
$logDir = Join-Path $root 'out\automation'
New-Item -ItemType Directory -Force $logDir | Out-Null
$log = Join-Path $logDir ("sync-metrics-{0}.log" -f (Get-Date -Format 'yyyyMMdd'))
Remove-Item Env:SHORTS_HEADLESS_JOBS -ErrorAction SilentlyContinue
$env:SHORTS_HEADLESS_SYNC = '1'
"[$(Get-Date -Format o)] inicio sync" | Out-File -Append -Encoding utf8 $log
& npx electron desktop/main.cjs *>> $log
"[$(Get-Date -Format o)] fin sync (exit $LASTEXITCODE)" | Out-File -Append -Encoding utf8 $log
