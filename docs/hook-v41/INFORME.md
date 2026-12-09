# Hook V4.1 en El Cuerpo en Claro: informe (2026-12-09)

Estado: **QA_PENDING**. Las reglas y el validador están integrados. No se ha generado voz ni publicado nada, y no hay ningún guion nuevo aprobado. **Consumo de API: 0** (ni ElevenLabs, ni Gemini, ni vidIQ).

## Auditoría de partida

- No existía ningún Hook V4 previo de Codex en este repositorio: no hay rastro de `visualHook`, `openQuestion` ni «Hook V4».
- Lo que ya había, y se reutiliza:
  - `GUIONES.md`, con la fórmula viral, la regla de la pregunta antes de 1,5 s y «Escrito para enviarse»;
  - el runner `tools/studio/run.mjs`, con las rúbricas `script@1` y `visual@1`;
  - `hook-estimate.cjs` y `qa.cjs → hookTiming`;
  - `recompose.mjs`, que recompone las props usando la voz en caché;
  - `visual-check.mjs`.
- Este canal sólo usa el personaje y los órganos, así que la biblioteca de objetos reconocibles (consolas, móviles…) no aplica aquí y no se ha creado. El caso piloto S20 Nintendo/Sony es de El Precio del Error y no se ha tocado.

## Cambios

| Archivo | Qué |
|---|---|
| `tools/claude-studio/GUIONES.md` | Sección «Hook V4.1»: los 3 principios, la estructura, los campos del guion, el validador y el experimento. Es el único sitio donde viven estas reglas. |
| `studio/rubrics/hook@1.json` | Rúbrica 30/20/25/15/10 con mínimos 85/80/80/85/75 y nota global ≥ 85. Distingue cuatro tipos de revisión: guion, fotogramas, movimiento y humana. |
| `tools/studio/hook.cjs` | `evaluate`: nota ponderada, mínimos, criterios sin evaluar (`null`) y aprobado provisional frente a definitivo. `checkScript`: detecta campos que faltan, `STATIC_HOOK`, `PREMATURE_REVEAL`, `QUESTION_LATE` y `FEW_CLUES`. |
| `tools/studio/run.mjs` | Comando `score <id> hook --review …`, que guarda `qa/hook-<review>-<evaluador>.json`, y `hookVoiceGate`, que impide pagar la voz de un guion con campos Hook V4.1 sin una revisión vigente que no falle. Los guiones anteriores no cambian. |
| `desktop/studio-hook-v41.test.cjs` | 7 tests: pesos, media ponderada, un gancho flojo no se compensa, nota < 85 con todos los mínimos aprobados, datos ausentes, pruebas negativas (gancho estático, revelación prematura, pregunta tardía, pocas pistas) y la puerta de voz. |

Verificación: `node scripts/check-desktop.cjs --local-only` da **643/643**. No se ha ejecutado `tsc` porque no ha cambiado ningún archivo TypeScript, ni `tools/check.mjs`.

## Piloto mudo: «agujetas» (Reel publicado, 1.197 reproducciones en IG)

- **A**: la dirección publicada.
- **B**: el mismo texto y la misma voz en caché, más un gancho visual en el beat 0 (`touch: thigh`, `swell: 0.35`, `expression: worried`).

Reproducción, que no gasta nada:

```
node docs/hook-v41/piloto-agujetas/compose.mjs docs/hook-v41/piloto-agujetas/B.json docs/hook-v41/piloto-agujetas/B
node tools/ai/visual-check.mjs docs/hook-v41/piloto-agujetas/B/props.json docs/hook-v41/piloto-agujetas/B/qa
```

Comparación de la escena 1 sin audio: `piloto-agujetas/A-vs-B-escena1.png`. Contact sheets en `A/qa` y `B/qa`.

**Nota de la revisión de fotogramas**: es un juicio mío sobre los fotogramas; el movimiento no se ha visto.

| | Gancho visual | Protagonista | Curiosidad | Revelación | Estética | Nota |
|---|---:|---:|---:|---:|---:|---:|
| A | 45 | 55 | 60 | 40 | 65 | **52,0** |
| B | 60 | 65 | 60 | 40 | 65 | **58,5** |

Las dos fallan, y por motivos que no se arreglan sólo con la imagen:

1. **Revelación prematura en el texto.** «¿Tienes agujetas? No es el ácido láctico: son microrroturas» da la respuesta en unos 4 s. `checkScript` lo detecta (`PREMATURE_REVEAL`). Arreglarlo exige un texto nuevo y, por tanto, voz de pago: necesita aprobación humana. Los otros Reels revisados siguen el mismo patrón: «¿Te da rampa corriendo? No es falta de agua», «¿Se apagan tus piernas? Es el muro».
2. **El primer fotograma es igual en A y en B.** El personaje está de pie, quieto y pequeño en plano entero: el motor parte de la pose neutra y la acción de `touch`/`swell` aparece hacia el 25 % de la escena. Para que haya acción desde el primer fotograma hace falta una capacidad general del motor: que el beat 0 empiece ya con la pose y el músculo activos, y en un plano más cerrado. No se ha implementado.

## Qué requiere revisión humana

- Aprobar que los próximos guiones se reescriban con la estructura V4.1: la pregunta sin respuesta y la revelación en el último 40 %. Esto implica voz nueva de pago.
- Decidir si se implementa en el motor «acción activa desde el primer fotograma» para el beat 0.
- El director sigue en pausa. Al reanudarlo, sus guiones con campos V4.1 se pararán en QA_PENDING hasta tener una revisión del gancho.

## Limitaciones

- Con muestras pequeñas no hay causalidad: las metas del experimento son hitos, no predicciones.
- La revisión del piloto es sólo de fotogramas: no se ha juzgado el movimiento ni el audio.
- `checkScript` detecta la revelación prematura por palabras clave declaradas y por la posición del beat. No entiende el significado del texto.

## Añadido el 2026-12-09: acción desde el primer fotograma

Capacidad general nueva: `preroll` (0–3 s) en el personaje `cartoon3d`.

- **Qué adelanta:** el reloj de transiciones del personaje (postura, `bodyTouch` y mezcla de acciones) y los músculos que empiezan con el plano. Así, el primer fotograma ya muestra la acción asentada y el músculo hinchado.
- **Qué no cambia:** el reloj de reposo y bucle (`t`), el de la escena (`sceneT`), los músculos que empiezan más tarde ni el final de cada ventana.
- **Dónde está:**
  - `EntitySchema` (`preroll`);
  - `CartoonCharacter3D` (`characterClock` y `prerolledMuscle`);
  - el catálogo de la IA (`desktop/engine-capabilities.cjs`).
- **Estudio:** `build.mjs` lo aplica solo (`PREROLL = 1.5`) en el beat 0 cuando lleva `touch`, `swell` o `muscles`, salvo que haga repeticiones (`reps`).
- **Prueba:** `tools/ai/preroll-smoke.ts`, registrado en `tools/check.mjs`.
- **Verificación:** `tsc` OK, check-desktop 643/643 y `tools/check.mjs` 75/75.

Piloto: en B2 (B recompuesto con el motor nuevo) el primer fotograma ya muestra al personaje agachado, agarrándose los muslos y con el cuádriceps hinchado. En A y en el B anterior salía de pie y quieto. Comparación en `piloto-agujetas/fotograma0-A-B-B2.png`.

Sigue pendiente:
- **Plano:** el personaje se ve pequeño, porque los músculos de pierna fuerzan el plano entero.
- **Texto:** la revelación prematura. Sin texto nuevo, que requiere voz de pago con aprobación, el piloto no puede aprobar.
