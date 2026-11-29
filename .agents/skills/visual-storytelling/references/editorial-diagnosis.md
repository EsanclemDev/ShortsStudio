# Diagnóstico editorial

Rúbrica (`desktop/quality.cjs → rubric`): hook 15, narrative 15, semantic 15, composition 10, pace 10, continuity 10, scienceAnimation 5, audio 5, captions 5, science 5, identity 5. Cada categoría devuelve `score`, `reason` y `evidence[]`. Lee la `evidence`, no sólo el número.

| Categoría baja | Causas típicas | Corrección general |
|---|---|---|
| hook | el primer plano es el presentador estático; idea revelada sin tensión | patrón 1 (contraste) o 7 (revelación) en los primeros 1,5 s |
| narrative | bloques que no progresan; takeaway que repite el hook | reordenar en causa → proceso → consecuencia → acción |
| semantic | la imagen no ejecuta el verbo; metáfora no relacionada | algoritmo de `narration-sync.md` + metáforas de `scientific-visualization` |
| pace | > 3 s sin cambio; o cortes caóticos < 1 s seguidos | densidad de beats de 2–4 s |
| continuity | cambios de color, vestimenta o escala de un órgano entre escenas | paleta estable, `appearance` propagada, misma escala por estructura |
| scienceAnimation | proceso mostrado como maqueta estática | animar el mecanismo (contracción, flujo, señal) |
| captions | subtítulos que tapan al sujeto o intervalos incoherentes | sujeto en el centro-superior; revisar `validation-report.json` |
| identity | presentador ausente o pasivo | patrón 6; gestos sincronizados |
| science | afirmaciones absolutas o cifras no respaldadas | ajustar el guion a la evidencia (`research.cjs`) y revisión humana |

Una corrección es válida sólo si se re-evalúa con el mismo modelo y la misma cobertura (ver `regression-testing`). Nunca se ajusta el prompt del evaluador para subir la nota.
