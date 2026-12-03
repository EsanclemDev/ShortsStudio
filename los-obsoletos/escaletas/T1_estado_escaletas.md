# Estado de las escaletas · T1

Lo mantiene el coordinador. Última actualización: 2026-12-03. Todo es propuesta salvo lo que figura como aprobado en el registro. Los clips son los del banco (`banco_movimientos_T1.md`). «Específicos» son los clips nuevos de Kling, con un máximo de 2 por capítulo (~11 s). No se ha generado nada.

| Cap. | Versión | Nota revisor | Duración | Voces (líneas/tomas) | Clips del banco usados | Específicos | Decisiones abiertas |
|---|---|---|---|---|---|---|---|
| 6 | v0.9 · **CONGELADO** | 85 (v0.6) → 89 (v0.8, r6) → **91** (v0.9, r7) | 142 s | 27 / 30 | B01, B02, B03, B04, B05, B06, B10 | 0 | D6-NOVA-PLANO, D6-NOVA-BATERIA, D6-ANONIMO, D6-MAGNUS-SABE, D6-LISTA, D6-IMPRESORA, D6-VOCES |
| 7 | v0.7 · **CONGELADO** | 86 (v0.4) → 89 (v0.6, r4) → **93** (v0.7, r5) | 142 s | 23 / 24 (25 con la variante B) | B01, B02, B03, B05, B06, B07, B09, B10, B11 | 0 | D7-CARIÑO-T1, G10, G12, G14, D7-GOLPECITO (falla), D7-ESCONDITE, D7-HORA/ORDEN, D7-LECTOR, D7-NIKO-OYE, «ADJUDICADO» |
| 8 | v0.3 · **CONGELADO** | 86 (v0.2) → **90** (v0.3, r3; canon_check sin hallazgos) | 146 s | 22 / 22 | B01, B03, B05, B06, B12, B13, B14 | 0 | G4 ([SÍ] sólo brilla), G6, G9, G14, D8-CARIÑO, D8-TASA, D8-SUENA, D8-INSPECTOR, D8-CIERRE-ALT |
| 9 | v0.3 · **CONGELADO** | 83 (v0.2) → **93** (v0.3, r3) | 136 s | 14 / 14 | B07, B08, B09, B10, B11 | 0 | G8 (APLAZADO / EN ESPERA), G1 (rótulo final / SIN USUARIO), G6, G14, D9-BUSCA |
| 10 | v0.3 · **CONGELADO** | 88 (v0.2) → **93** (v0.3, r3) | 147 s | 18 / 19 | B01, B02, B04, B05, B07, B08, B14 | 0 | G3, G6, G7, G8 («apla…»), G10, G14, D8-CARIÑO, D10-GOLPECITO (falla), D10-SILENCIO, D10-OLVIDARME |
| 11 | v0.3 · **CONGELADO** | 81 → 88 (v0.2) → **92** (v0.3, r3) | 139 s | 22 / 22 | B01, B03, B04, B05, B06, B13 | 0 | Título («Previamente, en su vida» / «La copia de seguridad»), D11-DONTUBO-LINEA, D11-TEATRILLO (memoria), G1, G2, G3, G11, G14 |
| 12 | v0.3 · **CONGELADO** | 81 → 87 (v0.2) → **91** (v0.3, r3) | 142 s | 25 / 27 | B01, B04, B05, B07, B08, B09, B10, B11, B13, B15 | 0 | G4 ([SÍ] persistente, cambia D6-SI), D12-FECHA, D12-LAZO, D12-GOLPECITO, D12-INVISIBLE, G14 |
| 13 | v0.3 · **CONGELADO** | 80 → 87 (v0.2) → **91** (v0.3, r3; 150 s sin margen, recorte «Oveja» preparado) | 150 s | 30 / 33 | B01, B03, B04, B05, B07, B08, B09, B10, B11, B12, B13, B14 | 0 | G4 (con C, «NOVA» parpadea), G5 («Pronto.»), D13-DURACION, 15 % de Nova, D13-NOVA-PUERTA, «muchacho» vuelve, G14 |

Ronda de convergencia del 2026-12-03 (el revisor verifica primero los arreglos de su informe anterior y solo resta por problemas nuevos P0/P1; umbral 90). Los 8 capítulos llegan a ≥ 90 y quedan congelados. Informes: `revision_r7` (cap. 6), `revision_r5` (cap. 7) y `revision_r3` (caps. 8–13). Propuesta nueva sin aprobar: remate de Don Tubo en la esc. 5 del cap. 7, «¿Mobiliario? ¡Yo tengo mando a distancia!» (lo recomienda el revisor). Las decisiones abiertas de la tabla siguen pendientes de Enrique.

**canon_check sobre las versiones congeladas** (2026-12-03, `--raiz escritor/canon`): 0 BLOQUEOS y 0 CONTRADICCIONES en los 8 capítulos.
- Cap. 6 v0.9: 1 aviso, en la línea 106: usa `g-antes-de-internet`, que aún no figura como usado. Al aprobar el capítulo hay que añadirlo a `usadoEn`.
- Cap. 7 v0.7: 1 aviso, en la línea 79: `g-impresora` ya consta como usado en la frase de prueba de voz de Sinclair. Hay que usarlo como callback con variación (G12, variante B).
- Caps. 8–13 v0.3: sin hallazgos.

## Riesgos de producción

- **B03 · Sinclair:** el clip es «sonrisa irónica / ceja» y Sinclair nunca sonríe. Hay que usar solo la ceja; si sale con sonrisa, se recorta o se sustituye por B01.
- **B14 · Niko:** el clip es «en su base». No sirve si Niko está en la mesa sin base.
- **Encogimientos de hombros y despedida con dos dedos (Glitch):** son capas FIJAS. Si producción no las acepta, se quitan sin tocar diálogo.
