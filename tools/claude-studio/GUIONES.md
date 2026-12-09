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

## Formato JSON (claude-studio)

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
- `sfx?`: `{ word, src: whoosh|pop|impact|heartbeat|water|success|warning|click .wav }`.

Planos (los decide `compose()`, no el guion): dos beats seguidos nunca repiten plano casi idéntico (|Δdistancia| < 15 %, |Δazimut| < 20°, |Δelevación| < 8°, en el corte o al inicio); si coinciden, el segundo pasa a 3/4 (~26°) hacia el otro lado, a americano con ligera elevación o a medio corto (2D: sólo tamaño). En `walk|run|climb` con órgano, el plano entero con los pies dura al menos 1,6 s antes del acercamiento, así que da a ese beat ≥ 3,7 s de texto si quieres paso y órgano.

Duración total: 20–30 s de locución, entre 55 y 80 palabras (G3, 2026-12-02: más retención y más repeticiones). La pregunta del hook debe acabar antes de 1,5 s: primera frase-pregunta de ≤ ~6 palabras cortas (≈ 16 letras; «¿Por qué te da hipo?» sí, «¿Qué le pasa a tu corazón al subir escaleras?» no). Se comprueba por texto antes de generar la voz (`tools/studio/hook-estimate.cjs`, ≈0,075 s/letra en preguntas, 0,09 en afirmaciones) y la QA lo mide después con los tiempos reales (G8a). Si el guion declara `variante` (`A` ≤ 30 s, `B` ≤ 20 s), `estimateDuration` (0,082 s/letra, error medio abs. 2,8 %) corta antes de la voz cuando pasa del máximo +5 %: B ≈ 45 palabras como mucho. Cierra con una frase que enlace con la primera (bucle): quien vuelve a empezar debe sentir que el vídeo continúa.
