# Informe semanal. Por defecto sólo escribe el prompt (sin coste).
# Con -RunClaude lo ejecuta con Claude Code (consume uso de Claude, no créditos de Gemini/ElevenLabs).
param([switch]$RunClaude)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path (Join-Path $PSScriptRoot '..\..')).Path
Set-Location $root
$outDir = Join-Path $root 'out\automation'
New-Item -ItemType Directory -Force $outDir | Out-Null
$week = Get-Date -UFormat '%Y-%V'
$promptFile = Join-Path $outDir "weekly-report-$week.prompt.txt"
$prompt = @"
Usa el agente contenido-vertical-retencion. Informe semanal $week de ShortsStudio, sólo lectura:
1) métricas locales sincronizadas (desktop/analytics.cjs, desktop/learning.cjs; métrica ausente no es 0);
2) producciones de la semana: node tools/manual/benchmark/measure.mjs --all --json out/automation/benchmark-$week.json;
3) resultados de editorial/semana-*.jobs.json.result.json;
4) patrones de gancho (secondPersonLived vs paradox, hookExperimentId) sin sobreajustar con n pequeño;
5) tres acciones para la próxima cola semanal.
Escribe el informe en docs/produccion/$week-semanal.md. No publiques, no lances producciones, no leas .secrets/social ni .env.
"@
$prompt | Out-File -Encoding utf8 $promptFile
Write-Output "Prompt: $promptFile"
if ($RunClaude) {
  $log = Join-Path $outDir "weekly-report-$week.log"
  Get-Content $promptFile -Raw | & claude -p --allowedTools 'Read,Grep,Glob,Bash,Write,Agent' *>> $log
  Write-Output "Log: $log"
}
