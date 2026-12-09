# Reglas de guion de «El cuerpo en claro»

Referencia: «¿Cuántos kilos levantas de verdad en una flexión?» (El Cuerpo Miente, 740.000 visitas en 3 semanas). Aprendemos de cómo lo hace y le metemos más chicha. No copiamos sus temas ni sus frases.

## Lo que hace bien y repetimos

1. **El hook toca al espectador.** Plantea un problema, un mito o algo de su ego («No te sale ni una flexión. No es que seas débil»). Nada de «¿por qué pasa X?» a secas.
2. **Cifras concretas y personales.** Cada beat lleva al menos una cifra que el espectador pueda aplicarse: kg, %, minutos, latidos, litros. Se pone en pantalla con `figure`.
3. **El mecanismo explicado con una metáfora física** (por ejemplo, «tu cuerpo es una tabla con una bisagra»).
4. **Consecuencia práctica.** Qué cambiar mañana.
5. **CTA para compartir con un pique.** «Envíaselo a ese amigo que…». Nunca se promete enviar nada.
6. **Ritmo de unos 4 s por plano.** Una idea por frase y frases cortas.

## La chicha que añadimos (donde les ganamos)

- **Rigor con fuente.** Toda cifra tiene una fuente real y verificable, como PubMed, una revisión o la guía de una sociedad médica. Ellos no citan nada.
- **El órgano o músculo real se ve trabajando** dentro del personaje: corazón, pulmones, diafragma, estómago… El personaje además hace la acción (sentadilla, curl, correr, beber).
- **Un dato «no sabías esto» extra** que el vídeo de referencia no tendría: la segunda capa del mecanismo.
- **Matiz honesto** cuando el mito es medio cierto. Da más credibilidad y más comentarios.

## Elección de tema y primera frase (datos de Instagram, 2026-12-02)

Fuente: `docs/motor-v2/G5-temas-instagram.md`. Los 4 Reels con más likes (76, 53, 43, 43) parten de una sensación que el espectador ha notado sin querer; los de «qué hace X sustancia» se quedan en 3–8. Es una hipótesis con 11 Reels: se revisa con más datos.

- **Tema:** prioriza fenómenos que el espectador nota en su cuerpo sin querer (espasmos, temblores, ruidos, picores, bostezos, flato, agujetas, rampas, hipo, piel de gallina…). Un tema de «qué hace X sustancia» sólo si se reformula desde la sensación («¿Por qué después del café te tiembla el pulso?»).
- **Primera frase:** pregunta en segunda persona que describe la sensación, no el mecanismo ni la sustancia.
- **Control:** compara los likes de Instagram a 24 h con la mediana del canal (~24). YouTube Shorts aún no discrimina.

## Escrito para enviarse (datos de Instagram, 2026-12-08)

12 Reels seguidos se paran entre 1.200 y 1.750 plays en Instagram (la prueba inicial con no seguidores). Tienen 0–6 compartidos y 0–13 guardados. Ni la QA de 90 ni un CTA al final cambian eso. Lo que hace que Instagram los enseñe a más gente es que se envíen y se guarden.

- **Elige el tema pensando en a quién se lo mandarías.** Antes de escribir, apunta en el guion a la persona concreta que el espectador reconoce, en el campo `enviarA` (no se locuta). Por ejemplo, «el que se pesa cada mañana» o «tu compañero que estira antes de correr». Si no sale nadie concreto, cambia de ángulo.
- **El motivo para compartir va en el cuerpo del vídeo, no sólo al final.** A mitad de vídeo, un beat desmiente o da la razón a esa persona con una cifra con fuente. El CTA final la vuelve a nombrar por lo que hace.
- **Un dato que merezca guardarse:** un número aplicable (minutos, gramos, series) en pantalla con `figure`.
- **Control a 24 h en Instagram:** compartidos/alcance y guardados/alcance frente a la mediana del canal (~0,15 % y ~0,3 %), y si el Reel pasa claramente de 1.400 plays y sigue creciendo.

## Hook V4.1: curiosidad visual y retención (2026-12-09)

Hipótesis, no regla demostrada: el primer cuello de botella es que el espectador deje de deslizar; después vienen la revelación y las ganas de compartir. Hay tres principios obligatorios en los guiones nuevos:

1. **Gancho visual.** Desde el primer fotograma tiene que haber una acción, un contraste o una anomalía que se entienda sin audio ni subtítulos, con acción en el primer segundo. Un título, un zoom o un cambio de plano no bastan, y un presentador que sólo habla o señala tampoco (`STATIC_HOOK`). Sirven el personaje agarrándose la zona que duele (`touch`), un músculo que se hincha (`swell`), una postura o una acción física. En el beat 0, `touch`, `swell` y `muscles` ya están activos en el primer fotograma (`preroll` automático). La metáfora se entiende y no induce a error.
2. **A quién le pasa.** El personaje vive el fenómeno, con un objetivo, una expectativa, una emoción o un riesgo, y se le ve actuando o reaccionando.
3. **Cuándo revelar la razón.** Se abre una pregunta concreta antes de 3–5 s (beat 0 o 1). Las pistas cambian lo que entiende el espectador y la respuesta llega en el último 40 % del vídeo. **La primera frase no da la respuesta**: «¿Tienes agujetas? No es el ácido láctico: son microrroturas» la resuelve en 3 s (`PREMATURE_REVEAL`). Nada de relleno ni de engaños.

Estructura orientativa (no comprimas frases para encajarla; los planos siguen al audio):

| Tramo | Qué pasa |
|---|---|
| 0–2 s | Anomalía visual y acción |
| 2–5 s | Protagonista, objetivo y conflicto |
| hasta ~75 % | Pistas y progresión causal, con un segundo estímulo de curiosidad |
| final | Revelación y consecuencia que se recuerde; bucle si encaja |

El CTA de envío y el dato para guardar («Escrito para enviarse») van después de la revelación.

**Campos del guion** (opcionales; si aparece alguno, el runner exige la estructura completa y una revisión del gancho antes de pagar la voz):

- `visualHook`: `{ beat, anomaly, silent }` (`silent` = qué entiende alguien sin sonido).
- `protagonist`: `{ who, goal, emotion? }`.
- `openQuestion`: `{ text, beat }`.
- `clues`: `[{ beat, text }]`, al menos 2 antes de la revelación.
- `reveal`: `{ beat, text, keywords }`. Si alguna de las `keywords` (la respuesta) aparece antes de su `beat`, es una revelación prematura.

Comprueba: `tools/studio/hook.cjs → checkScript`.

**Validador independiente** (`studio/rubrics/hook@1.json`, `node tools/studio/run.mjs score <id> hook --review script|frames|motion|human --criteria '{…}'`):

| Criterio | Peso | Mínimo |
|---|---:|---:|
| Gancho visual sin sonido | 30 % | 85 |
| Protagonista e identificación | 20 % | 80 |
| Curiosidad y tensión | 25 % | 80 |
| Revelación y satisfacción | 15 % | 85 |
| Calidad visual y estética | 10 % | 75 |

- **Aprobación:** media ponderada ≥ 85 y todos los mínimos. Un gancho flojo no se compensa con estética.
- **Criterios no evaluados:** cuando no se pueda juzgar algo (p. ej. el movimiento si sólo hay fotogramas), se pone `null` y ese criterio queda sin evaluar, sin inventar la nota.
- **Tipos de revisión:** la de guion y la de fotogramas sólo dan un aprobado provisional; la aprobación de verdad es en movimiento o humana.
- **Puertas separadas:** la técnica (auditoría, zonas seguras) y la de veracidad (cifras con fuente) son aparte.
- **Qué es la nota:** un juicio editorial, no una predicción de viralidad.

**Experimento:** los tres próximos Shorts mantienen estilo, narrador en off y duración comparables. Se comparan a 3, 24 y 48 h con vistas, % que se queda viendo, % medio visto, compartidos, guardados y suscriptores. Metas: primero más del 45 % que se queda, después 60–70 %; 5 compartidos por cada 1.000 vistas. Superar 2.000 vistas es un hito, no una garantía. No se duplican publicaciones para simular un A/B.

## Formato JSON (claude-studio)

- `parallax?` (guion): `true` añade capas de profundidad al fondo (manchas lejanas, anillos tipo célula a media distancia y motas cerca de cámara). Dan parallax real al mover la cámara y derivan a 0,03 : 1 : 1,6. Piloto en `docs/hook-v41/piloto-palitos/`.
- `bodyStyle?` (guion, 2D): `"stick"` dibuja al personaje como muñeco de palitos (mismas poses y caras; sin ropa ni pelo). Piloto en `docs/hook-v41/piloto-palitos/`.

Cada `beat` lleva:

- `text`: 8–18 palabras.
- `organ`: uno o varios de `brain|heart|lungs|diaphragm|stomach|kidneys|intestines`, o `null`.
- `organAnimation?`
- `action`: uno de `talk|explain|point|think|surprised|wave|thumbsUp|flex|bicepsCurl|exhausted|celebrate|drink|run|walk|climb|breathe|nod|shrug` (climb = subir escaleras en el sitio; breathe, nod y shrug son alias de talk, explain y surprised).
- `narrador: "off"` (nivel guion): narrador en off; el personaje actúa y no habla (sin lipsync; talk→reposo, explain→señalar). Por defecto en los vídeos 3D a partir de ahora: elige acciones físicas (run, walk, climb, flex, drink, exhausted, celebrate, point, surprised).
- `posture?`: uno de `stand|squat|kneel|sit|hinge|lie`.
- `muscles?`: grupos que se iluminan durante el beat (sólo 3D): `quadriceps|hamstrings|glutes|calves|tibialis|adductors|biceps|triceps|deltoids|forearms|pectorals|abdominals|lumbar`. Úsalo cuando el texto hable de músculo o de una zona (cintura → abdominals).
- `swell?`: 0–0,6. Los `muscles` del beat además se hinchan (volumen ×(1+swell); sube en ≤1,5 s y se mantiene). Para pump, hinchazón, inflamación o «se llena de sangre».
- `touch?` (sólo 3D): una de `head|face|neck|chest|stomach|hip|thigh|knee|shin|foot`; el personaje se lleva las manos ahí (bodyTouch; p. ej. `shin` para una rampa en el gemelo: se agacha y se agarra). No con posturas de estiramiento.
- `reps?`: periodo en segundos (0,8–6) para hacer repeticiones de pie ↔ `posture` (p. ej. sentadillas).
- `expression`: uno de `neutral|happy|surprised|worried|thinking`.
- `figure?`: `{ value: "≤8 caracteres", unit?: "≤14", label?: "≤40", tone: good|bad|neutral, at: "palabra donde aparece" }`. En 2D vertical, si el acercamiento aún lleva el pelo a la franja de la caja, la cifra espera a que quede libre (0,4–1,2 s tras `at`); un rótulo de más de 30 caracteres ocupa dos líneas y abre el plano. Si `at` cae a < 1,5 s del final de un beat con órgano, la cifra puede quedarse encima del pelo (aviso `cifra scene-N`): adelanta la palabra.
- `sfx?`: `{ word, src: whoosh|pop|impact|heartbeat|water|success|warning|click .wav }`. También `cc0/01_whoosh_swing … cc0/11_zap_short.wav` (CC0, ver `public/audio/sfx/cc0/LICENSES.txt`; revisar de oído).
- `jolt?`: periodo en segundos (0,6–3) de un respingo vertical brusco del personaje desde el fotograma 0 (hipo, sobresalto). En 2D cuenta como acción visible del gancho.
- `joltText?`: onomatopeya de cómic (≤ 12 caracteres, p. ej. «¡HIC!») que salta en cada respingo, entre la caja del gancho y el órgano. Sólo con `jolt`.
- Automático (no se escribe en el guion): cada beat a partir del segundo entra con un barrido rápido (`whip`, 5 fotogramas) y un whoosh; cada emote suena con un pop (sale a los 0,35 s del beat si no hay `emoteAt`) y cada cifra con un tic.
- `place?` (2D; guion o beat, el del beat manda): escenario ilustrado detrás del personaje, `public/images/escenarios/<place>.jpg` (p. ej. `cocina`). El personaje pisa el suelo dibujado. Para crear uno nuevo (gasta cuota de Codex; con autorización): `node tools/claude-studio/escenario.mjs <nombre> "<qué se ve>"`. Con `place` no se dibuja el `backdrop` de shader.
- `backdrop?` (guion o beat; el del beat manda): fondo de shader animado detrás de la escena: `neuro` (red de neuronas: cerebro, nervios), `blobs` (gotas que se funden: células, sangre, grasa), `mesh` (degradado vivo, fondo general). Colores del acento de la escena.
- `emote?` (2D): símbolo de cómic sobre la cabeza para leer la emoción sin audio: `exclaim` (!), `question` (?), `sweat` (gotas: nervios, calor), `anger` (marca de enfado), `spark` (destello: dato bueno), `bulb` (idea), `zzz` (sueño), `dots` (pensando), `hearts`, `stars` (mareo). `emoteAt?`: segundos desde el inicio del beat (por defecto 0). Uno por beat; no lo pongas en el beat del gancho si ya lleva `joltText`.
- `joltSfx?`: sonido de `public/audio/sfx` en el pico de cada respingo (p. ej. `cc0/03_slap_hit.wav`). Sólo con `jolt`.

Planos (los decide `compose()`, no el guion): dos beats seguidos nunca repiten plano casi idéntico (|Δdistancia| < 15 %, |Δazimut| < 20°, |Δelevación| < 8°, en el corte o al inicio); si coinciden, el segundo pasa a 3/4 (~26°) hacia el otro lado, a americano con ligera elevación o a medio corto (2D: sólo tamaño). En `walk|run|climb` con órgano, el plano entero con los pies dura al menos 1,6 s antes del acercamiento, así que da a ese beat ≥ 3,7 s de texto si quieres paso y órgano.

Duración total: 20–30 s de locución, entre 55 y 80 palabras (G3, 2026-12-02: más retención y más repeticiones). La pregunta del hook debe acabar antes de 1,5 s: primera frase-pregunta de ≤ ~6 palabras cortas (≈ 16 letras; «¿Por qué te da hipo?» sí, «¿Qué le pasa a tu corazón al subir escaleras?» no). Se comprueba por texto antes de generar la voz (`tools/studio/hook-estimate.cjs`, ≈0,075 s/letra en preguntas, 0,09 en afirmaciones) y la QA lo mide después con los tiempos reales (G8a). Si el guion declara `variante` (`A` ≤ 30 s, `B` ≤ 20 s), `estimateDuration` (0,082 s/letra, error medio abs. 2,8 %) corta antes de la voz cuando pasa del máximo +5 %: B ≈ 45 palabras como mucho. Cierra con una frase que enlace con la primera (bucle): quien vuelve a empezar debe sentir que el vídeo continúa.
