# Producción nocturna: toma la siguiente cola editorial/semana-*.jobs.json sin .result.json y la lanza headless.
# GASTA CRÉDITOS (Gemini y ElevenLabs). Nunca publica: el pipeline termina en review_required.
# Tope: si la cola tiene más trabajos que -MaxJobs no se lanza (cada trabajo usa como máximo 48 intentos HTTP de IA).
param([int]$MaxJobs = 3)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
Set-Location $root
$logDir = Join-Path $root 'out\automation'
New-Item -ItemType Directory -Force $logDir | Out-Null
$log = Join-Path $logDir ("nightly-{0}.log" -f (Get-Date -Format 'yyyyMMdd'))
function Write-Log([string]$m) { "[$(Get-Date -Format o)] $m" | Out-File -Append -Encoding utf8 $log }

$lock = Join-Path $logDir 'nightly.lock'
if (Test-Path $lock) { Write-Log "Otra producción en curso ($lock). Salgo."; exit 0 }
if (Get-Process electron -ErrorAction SilentlyContinue) { Write-Log 'Electron ya está en ejecución. Salgo.'; exit 0 }

$queue = Get-ChildItem (Join-Path $root 'editorial') -Filter 'semana-*.jobs.json' |
  Where-Object { -not (Test-Path ($_.FullName + '.result.json')) -and -not (Test-Path ($_.FullName + '.log.jsonl')) } |
  Sort-Object Name | Select-Object -First 1
if (-not $queue) { Write-Log 'No hay colas semanales pendientes.'; exit 0 }

$spec = Get-Content $queue.FullName -Raw -Encoding utf8 | ConvertFrom-Json
$n = @($spec.jobs).Count
if ($n -lt 1) { Write-Log "Cola vacía: $($queue.Name)"; exit 0 }
if ($n -gt $MaxJobs) { Write-Log "Cola $($queue.Name) con $n trabajos > tope $MaxJobs. No se lanza."; exit 1 }

foreach ($k in 'GEMINI_API_KEY','ELEVENLABS_API_KEY') {
  $v = [Environment]::GetEnvironmentVariable($k, 'User')
  if (-not $v) { Write-Log "Falta la variable de usuario $k. No se lanza."; exit 1 }
  Set-Item "env:$k" $v
}
Remove-Variable v
Remove-Item Env:SHORTS_HEADLESS_SYNC -ErrorAction SilentlyContinue
$env:SHORTS_HEADLESS_JOBS = $queue.FullName

New-Item -ItemType File $lock | Out-Null
try {
  Write-Log "Inicio $($queue.Name) ($n trabajos, tope $MaxJobs)"
  & npx electron desktop/main.cjs *>> $log
  Write-Log "Fin $($queue.Name) (exit $LASTEXITCODE). Resultado: $($queue.FullName).result.json"
} finally {
  Remove-Item $lock -Force
}
