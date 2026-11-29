# «Así es como funciona 3D»: estrategia, plan y registro

Canal: @asiescomofunciona3d · id `asiescomofunciona3d` · estilo `mechanism3d` · voz Mateo (ElevenLabs) · sólo YouTube.

## 1. Estrategia

**Posicionamiento.** «Abre el objeto que usas cada día y entiéndelo en 40 segundos.» El objeto en corte 3D es el protagonista. Cada vídeo explica **una sola idea física** (convección, magnetrón, sifón, compresor…) y corrige un error común. Nos diferenciamos de los canales de animación en inglés con español nativo, un ritmo de Short y piezas que se mueven en cada plano. No hay presentador.

**Público.** Lo forman tres grupos, de 18 a 45 años, de España y Latinoamérica:
- los curiosos de «¿cómo funciona?»;
- los compradores que dudan entre aparatos (freidora u horno, inverter o no);
- los manitas que quieren arreglar algo (cisterna, cerradura).

La intención de búsqueda es alta y perenne: «cómo funciona X», «por qué X no…».

**Pilares.** Hay un pilar por día de la semana para mantener la serie:
1. **Cocina** (freidora, microondas, nevera, cafetera, olla exprés, vitro de inducción).
2. **Casa** (cisterna, cerradura, termo, aire acondicionado, enchufe/diferencial).
3. **Bolsillo** (auriculares ANC, móvil cargando, tarjeta contactless, mando, pantalla táctil).
4. **Mitos y errores** («el microondas calienta de dentro afuera», «la nevera produce frío»).
5. **Comparativas** (A frente a B por dentro). Este pilar es el que más comentarios genera.

**Formato Short (30–45 s, 1080×1920).**

| Segundo | Bloque | Qué se ve |
|---|---|---|
| 0–2 | Hook: pregunta o error común | Objeto cerrado, plano cerrado y un texto grande |
| 2–5 | Giro: «no es X, es Y» | El objeto se abre en corte |
| 5–28 | Mecanismo en 3–4 pasos («Primero… Segundo…») | Una pieza activa por paso, con flujo, calor, giro o color |
| 28–36 | Idea única resumida en una frase | Plano general del corte con todo funcionando |
| 36–42 | Cierre: pregunta A/B para comentar (sin promesas) | Vuelta al objeto cerrado para que el vídeo enlace en bucle |

**Formato largo (8–12 min, 1920×1080).** Agrupa 2 o 3 Shorts del mismo objeto o pilar:
- 0:00 Hook (30 s) con el plano más espectacular y la promesa.
- Capítulo 1: qué hace el objeto y el error común (1–2 min).
- Capítulos 2–4: un mecanismo por capítulo (2 min cada uno), con un plano del motor, un diagrama de flujo y una frase de resumen.
- Capítulo 5: comparativa, trucos o fallos típicos (1–2 min).
- Cierre: pregunta para comentar y enlace al Short relacionado.

Cada capítulo lleva su tarjeta y su marca de tiempo, que el script genera en `chapters.txt`.

**Títulos.** Máximo 55 caracteres, con el objeto al principio y la curiosidad al final. Patrones:
- «La freidora de aire NO fríe: así funciona por dentro»
- «¿Por qué tu microondas no calienta el centro?»
- «Abrimos una cisterna: el truco de 3 piezas»

**Miniaturas (1280×720, procedurales).**
- A la izquierda, de 2 a 3 palabras enormes en mayúsculas, con la segunda línea en naranja `#ff8a1f`.
- A la derecha, el corte 3D con un brillo cálido.
- Insignia «3D» y fondo azul oscuro técnico. Nunca caras ni flechas falsas.
- Se generan con `tools/longform/thumbnail.mjs`.

**KPIs.**

| Métrica | Objetivo de las semanas 1–2 | Objetivo del mes 2 |
|---|---|---|
| Shorts: % de espectadores que se quedan después del hook (*viewed vs swiped*) | ≥ 70 % | ≥ 75 % |
| Shorts: retención media | ≥ 80 % de la duración | ≥ 90 % |
| Largos: CTR de la miniatura | ≥ 5 % | ≥ 7 % |
| Largos: duración media vista | ≥ 35 % | ≥ 45 % |
| Comentarios por cada 1.000 vistas | ≥ 3 | ≥ 5 |
| Suscriptores por cada 1.000 vistas | ≥ 2 | ≥ 3 |
| Calidad del motor (Shorts) | puerta 85/85 con 0 críticos | idem |

Cada viernes revisamos qué pilar y qué patrón de título rinden más. No se cambian las reglas con menos de 5 vídeos por variante.

## 2. Plan de las dos primeras semanas (28 Shorts + 14 largos)

Prioridad: P1 = objeto universal con alta búsqueda; P2 = muy buscado; P3 = de nicho o más difícil de animar.

### Shorts

| # | P | Objeto | Hook | Idea única | Plano clave | Título tentativo |
|---|---|---|---|---|---|---|
| 1 | P1 | Freidora de aire | ¿Crujiente sin aceite? | Convección forzada a alta velocidad | Corte con el ventilador girando y el aire en espiral | La freidora de aire NO fríe |
| 2 | P1 | Freidora de aire | ¿Por qué hay que agitar la cesta? | Las zonas de sombra del flujo | Patatas que tapan el aire y una zona fría azul | Por qué agitar la cesta de la freidora |
| 3 | P1 | Microondas | ¿Por qué el centro sale frío? | Las ondas estacionarias tienen nodos | Mapa de calor con puntos calientes y fríos | Por qué tu microondas no calienta el centro |
| 4 | P1 | Microondas | ¿Para qué sirve el plato que gira? | Mover la comida por los vientres de onda | Plato girando sobre el patrón de ondas | El plato del microondas tiene un truco |
| 5 | P1 | Nevera | Tu nevera no fabrica frío | Saca el calor fuera (ciclo del refrigerante) | Gas que circula del compresor al condensador | Tu nevera no hace frío: lo saca |
| 6 | P1 | Nevera | ¿Por qué quema la parte de atrás? | El condensador expulsa el calor | Rejilla trasera roja y flechas de calor | Por qué quema la parte de atrás de la nevera |
| 7 | P1 | Cisterna | ¿Cómo sabe cuándo parar? | La boya cierra la válvula | La boya sube y la válvula se cierra | El truco de la cisterna para no desbordarse |
| 8 | P1 | Cisterna | ¿Por qué gotea sin parar? | La clapeta no sella | Una fuga en la goma y un hilo de agua | Por qué tu cisterna gotea sin parar |
| 9 | P1 | Cerradura | ¿Cómo sabe que es tu llave? | Los pernos alineados en la línea de corte | Los pernos suben al entrar la llave | Así reconoce tu llave una cerradura |
| 10 | P2 | Cerradura | ¿Por qué falla una llave copiada? | Medio milímetro desalinea los pernos | Un perno se queda fuera y el rotor no gira | Por qué falla una llave copiada |
| 11 | P1 | Auriculares ANC | ¿Silencio sumando ruido? | Interferencia destructiva | Una onda y su opuesta se suman y quedan planas | Así borran el ruido tus auriculares |
| 12 | P2 | Auriculares ANC | ¿Por qué no anulan las voces? | Sólo anulan bien el ruido grave y constante | Onda grave anulada frente a onda aguda que pasa | Por qué tus auriculares no anulan voces |
| 13 | P1 | Olla exprés | ¿Por qué cocina el doble de rápido? | La presión sube el punto de ebullición | Termómetro a 120 °C y válvula silbando | El secreto de la olla exprés |
| 14 | P2 | Olla exprés | ¿Puede explotar? | La válvula de seguridad libera presión | Manómetro en rojo y la válvula se abre | ¿Puede explotar una olla exprés? |
| 15 | P1 | Inducción | ¿Por qué no quema la mano? | El campo calienta la sartén, no la placa | Bobina, campo magnético y la sartén al rojo | La vitro de inducción no calienta |
| 16 | P2 | Inducción | ¿Por qué no funciona con tu sartén? | Hace falta un fondo ferromagnético | Imán que se pega y otro que no | Por qué tu sartén no va en inducción |
| 17 | P1 | Móvil cargando | ¿Qué pasa dentro de la batería? | Los iones de litio cambian de lado | Iones que viajan entre el ánodo y el cátodo | Qué pasa dentro de tu batería al cargar |
| 18 | P1 | Carga rápida | ¿Por qué frena al 80 %? | Fase de voltaje constante | Gráfica de carga y los iones «aparcando» | Por qué la carga rápida frena al 80 % |
| 19 | P2 | Contactless | ¿Pagar sin pila en la tarjeta? | Inducción desde el datáfono | La antena de la tarjeta se enciende con el campo | Tu tarjeta no tiene pila: así paga |
| 20 | P2 | Pantalla táctil | ¿Cómo sabe dónde tocas? | El dedo cambia la capacitancia | Rejilla de electrodos con el punto iluminado | Así sabe tu pantalla dónde tocas |
| 21 | P2 | Termo eléctrico | ¿Por qué se acaba el agua caliente? | La estratificación y la entrada de agua fría | Capas de color en el tanque | Por qué se acaba el agua caliente |
| 22 | P2 | Aire acondicionado | Enfría tu casa calentando la calle | Bomba de calor (relación con la nevera) | Interior azul, exterior rojo y el ciclo entre ambos | El aire acondicionado calienta la calle |
| 23 | P2 | Inverter | ¿Por qué gasta menos? | El compresor varía la velocidad en vez de arrancar y parar | Dos compresores: on/off frente a regulado | Qué significa inverter de verdad |
| 24 | P2 | Cafetera italiana | ¿Por qué sube el café? | La presión del vapor empuja el agua | Agua que sube por el embudo | Así sube el café en la cafetera italiana |
| 25 | P2 | Cafetera de cápsulas | ¿Qué hace la aguja? | Perfora la cápsula e inyecta agua a 15 bar | Aguja, chorro y crema | Lo que pasa dentro de una cápsula |
| 26 | P3 | Diferencial | ¿Por qué salta la luz? | Detecta corriente que se escapa | Corrientes de ida y vuelta desequilibradas | Por qué salta el diferencial |
| 27 | P3 | Mando a distancia | Luz que no ves | Pulsos de infrarrojo codificados | LED y tren de pulsos que se hace visible | Tu mando dispara luz invisible |
| 28 | P3 | Tostadora | ¿Cómo sabe cuándo saltar? | Una lámina bimetálica o un temporizador | La lámina se curva y libera el pestillo | Así sabe tu tostadora cuándo saltar |

### Largos (14)

| # | P | Agrupa los Shorts | Título tentativo | Plano o miniatura |
|---|---|---|---|---|
| L1 | P1 | 1, 2 | La freidora de aire NO fríe: así funciona por dentro | Corte con el ciclón de aire (miniatura de ejemplo ya hecha) |
| L2 | P1 | 3, 4 | El microondas por dentro: por qué el centro sale frío | Mapa de calor |
| L3 | P1 | 5, 6 | Tu nevera no hace frío: el ciclo que la mueve | Circuito del refrigerante |
| L4 | P1 | 7, 8 | La cisterna por dentro: 3 piezas y 2 averías típicas | Boya y clapeta |
| L5 | P1 | 9, 10 | Cómo sabe tu cerradura que es tu llave | Pernos alineados |
| L6 | P1 | 11, 12 | Auriculares con cancelación de ruido, explicados | Ondas opuestas |
| L7 | P1 | 13, 14 | Olla exprés: presión, temperatura y seguridad | Manómetro |
| L8 | P1 | 15, 16 | Inducción frente a vitro: lo que pasa bajo la sartén | Bobina y campo |
| L9 | P1 | 17, 18 | Qué pasa en tu batería cuando cargas el móvil | Iones moviéndose |
| L10 | P2 | 19, 20, 27 | Tecnología invisible: contactless, pantalla táctil y mando | Campo y rejilla |
| L11 | P2 | 22, 23, 5 | Aire acondicionado e inverter: la nevera de tu casa | Ciclo interior y exterior |
| L12 | P2 | 24, 25 | Cafetera italiana frente a cápsulas por dentro | Dos cortes en paralelo |
| L13 | P2 | 21, 26 | El termo y el diferencial: lo que nadie mira en casa | Tanque estratificado |
| L14 | P3 | 28 + recopilatorio | 10 objetos de cocina por dentro en 10 minutos | Mosaico de cortes |

**Orden de producción.** Cada día van 2 Shorts del mismo objeto y el largo que los agrupa: el día 1 son los Shorts 1 y 2 con L1, el día 2 los Shorts 3 y 4 con L2, y así sucesivamente. Los planos del motor de los Shorts se reutilizan en el largo.

## 3. Vía FFmpeg para el vídeo largo (prototipo)

- `tools/longform/build-longform.mjs <guion.json> <outDir>`: monta un vídeo de 1920×1080 a 30 fps.
  - Tipos de plano por capítulo:
    - `title`: tarjeta de capítulo con una barra animada.
    - `statement`: frase grande.
    - `diagram`: nodos en secuencia, flechas y una partícula de flujo.
    - `engine`: PNG o MP4 del motor con Ken Burns, fondo desenfocado y rótulo lateral.
  - Fondo: degradado animado con rejilla técnica.
  - Transición `xfade` configurable.
  - Subtítulos ASS a partir de `captions.json` (por palabras) o, en su defecto, del texto de cada capítulo.
  - Audio: voz con `offset`, o silencio como placeholder.
  - Genera también `chapters.txt` para la descripción de YouTube.
- `tools/longform/audit-longform.mjs <mp4> [--allow-silence]`: comprueba la resolución y el audio, y busca negro (`blackdetect`) y silencios de más de 2 s. Escribe `audit.json` y devuelve el código 1 si encuentra algún problema.
- `tools/longform/thumbnail.mjs <spec.json> <out.png>`: genera una miniatura procedural de 1280×720.
- Ejemplo: `tools/longform/example-freidora.json` produce `out/longform-demo/longform-demo.mp4` (52 s, con la voz real de la freidora). La auditoría da OK: sin negro, sin silencios y con audio.
- Límites actuales:
  - Los planos `engine` son stills del motor; un clip MP4 también vale.
  - Los stills de la producción de la freidora son flojos: muestran poco objeto y llevan el subtítulo vertical incrustado. Habrá que renderizarlos sin subtítulos cuando el estilo `mechanism3d` esté arreglado.
  - Un largo real de 8–12 min necesita su propia locución.

## 4. Registro de producción

| Fecha | Tema | Vía | Editorial | Visual | Críticos | Cambio de motor | Resultado |
|---|---|---|---|---|---|---|---|
| 2026-11-29 | Demo largo freidora (voz existente) | FFmpeg | — | — | 0 (auditoría FFmpeg OK) | ninguno | prototipo, no se publica |

## Decisión del usuario (2026-11-29)

- Vídeo largo = horizontal 16:9 que no sea Short, con unos **2.000 caracteres de locución** (≈2–2,5 min, 3–5 capítulos). Sustituye al formato de 8–12 min de arriba.
- **Sin reintentos de ElevenLabs**: una locución por vídeo.
- Presupuesto semanal aproximado de voz: 14 Shorts (~600 caracteres) + 7 largos (~2.000) ≈ 22.000 caracteres.
