# Automatización (preparada, NO activada)

| Script | Qué hace | ¿Gasta créditos? |
|---|---|---|
| `sync-metrics.ps1` | `SHORTS_HEADLESS_SYNC=1 npx electron desktop/main.cjs`; log en `out/automation/sync-metrics-<fecha>.log` | No (sólo APIs de analítica) |
| `nightly-production.ps1 [-MaxJobs 3]` | Lanza la siguiente `editorial/semana-*.jobs.json` sin `.log.jsonl` ni `.result.json`; carga claves de usuario sin mostrarlas; lock + no arranca si Electron ya corre; no lanza si la cola supera `-MaxJobs` (≤ 48 intentos IA por trabajo). Nunca publica. | **Sí** (Gemini + ElevenLabs) |
| `weekly-report.ps1 [-RunClaude]` | Escribe el prompt del informe en `out/automation/weekly-report-<AAAA-WW>.prompt.txt`. Con `-RunClaude` lo ejecuta con `claude -p` (agente `contenido-vertical-retencion`), salida en `docs/produccion/<AAAA-WW>-semanal.md` | Sin `-RunClaude`: no. Con él: uso de Claude |

Probar a mano (desde la raíz del repo):

```
powershell -NoProfile -ExecutionPolicy Bypass -File tools\automation\sync-metrics.ps1
powershell -NoProfile -ExecutionPolicy Bypass -File tools\automation\weekly-report.ps1
```

## Registrar en el Programador de tareas (cmd o PowerShell, como el usuario actual)

```
schtasks /Create /TN "ShortsStudio\SyncMetrics" /SC HOURLY /MO 1 /TR "powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"C:\Users\Enrique\Projects\ShortsStudio\shorts-engine\tools\automation\sync-metrics.ps1\"" /F
schtasks /Create /TN "ShortsStudio\NightlyProduction" /SC DAILY /ST 03:00 /TR "powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"C:\Users\Enrique\Projects\ShortsStudio\shorts-engine\tools\automation\nightly-production.ps1\" -MaxJobs 3" /F
schtasks /Create /TN "ShortsStudio\WeeklyReport" /SC WEEKLY /D MON /ST 09:00 /TR "powershell.exe -NoProfile -ExecutionPolicy Bypass -File \"C:\Users\Enrique\Projects\ShortsStudio\shorts-engine\tools\automation\weekly-report.ps1\"" /F
```

Para que el informe semanal llame a Claude, añade ` -RunClaude` al final de `/TR` (requiere `claude` en PATH y sesión iniciada).
Las tareas se ejecutan sólo con la sesión iniciada (por defecto); las variables de usuario `GEMINI_API_KEY` y `ELEVENLABS_API_KEY` deben existir.

## Consultar, desactivar, borrar

```
schtasks /Query /TN "ShortsStudio\NightlyProduction" /V /FO LIST
schtasks /Change /TN "ShortsStudio\NightlyProduction" /DISABLE
schtasks /Change /TN "ShortsStudio\NightlyProduction" /ENABLE
schtasks /Delete /TN "ShortsStudio\NightlyProduction" /F
```

(Igual con `ShortsStudio\SyncMetrics` y `ShortsStudio\WeeklyReport`.)
