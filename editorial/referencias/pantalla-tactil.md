# Referencia: «Cómo nota tu dedo la pantalla del móvil» (87 s, 720×1280, 30 fps)

Análisis local (FFmpeg + Whisper), sin IA de pago. Fuente: vídeo de terceros, usado sólo para extraer técnicas; no se reutiliza ningún contenido, imagen, voz ni texto.

## Audio
- **Voz sola, muy densa:** ~210 palabras/min de media (240 en los 5 s iniciales, 185 al cierre). La pausa más larga entre palabras: 0,38 s, justo antes de la pregunta clave («¿qué es lo que está notando de verdad?»).
- **Sin huecos:** sólo 5 silencios de ~0,26 s en 87 s, siempre en un cambio de bloque (3,3 · 22,1 · 57,1 · 73,5 · 81,1 s). Ritmo y respiración marcan las secciones, no los cortes de imagen.
- **Mezcla:** −14 LUFS integrados, LRA 2,4 LU (muy comprimida, volumen constante). Música/SFX apenas presentes; la voz lo lleva todo.

## Guion (estructura)
1. **Paradoja (0–3 s):** «nota el roce más suave… pero si aprietas con un boli con todas tus fuerzas, ni se entera».
2. **Pregunta + mito (3–8 s):** «¿Qué nota de verdad? No es la presión».
3. **Respuesta en una frase (8–10 s):** «mide la electricidad de tu cuerpo».
4. **Situación cotidiana (10–13 s):** invierno, guantes, te llaman.
5. **Mecanismo paso a paso (13–50 s):** rejilla → carga en cada cruce → cuerpo = agua con sal → el dedo se lleva carga → bajada = toque → multitáctil.
6. **Vuelta a la paradoja (50–60 s):** el guante no conduce → «para el móvil nadie lo ha tocado».
7. **Dos aplicaciones (60–75 s):** la lluvia (cada gota parece un dedo) y los guantes táctiles (hilo conductor).
8. **Giro final (75–82 s):** «tu pantalla nunca ha sentido tu dedo; ha sentido que un poquito de carga se esfumaba».
9. **CTA social concreto (82–87 s):** «envíaselo a ese amigo al que nunca le funciona el móvil con las manos mojadas».

## Imagen
- **Un único motivo visual recurrente** (corte en capas dedo/cristal/rejilla/píxeles) al que se vuelve 5–6 veces; cada vuelta añade una variación (dedo, boli, guante, gota, hilo).
- **Cámara continua entre escalas**, con un solo corte duro (68,4 s): móvil en mano → pantalla → rejilla isométrica → iones dentro del dedo → vuelta.
- **Datos vivos:** valores en cada nodo (100 → 62) que bajan al acercar el dedo; círculos que marcan los puntos tocados (dos dedos = dos círculos).
- **Cada frase tiene su prueba visual:** «agua con sal» → Na⁺/Cl⁻ moviéndose dentro de la yema; «cada gota parece un dedo» → gotas que generan toques en la pantalla.
- **Estética:** fondo azul noche casi negro, un solo acento (dorado/eléctrico), tono piel; profundidad de campo; un sujeto por plano.
- **Subtítulos:** arriba (zona superior, no inferior), 1–3 palabras, palabra clave con recuadro y emoji ocasional (🧤 💧).

## Aprendizaje aplicable al motor (general, no específico)
| Regla | Dónde aplicarla |
|---|---|
| Gancho = paradoja observable en ≤3 s + pregunta + «no es X» | `ScriptPrompt` / `narrativa-audiovisual` |
| Respuesta en 1 frase antes del mecanismo | guion |
| Mecanismo en 4–6 pasos, cada uno con su imagen-prueba | `VisualBeatCompiler`, `DirectorRules` |
| Un motivo visual recurrente con variaciones | `DirectorRules` (nueva regla «una idea, un motivo») |
| Transición = zoom entre escalas; cortes duros ≤1–2 por vídeo | transición de zoom + reparador |
| Datos vivos ligados al evento narrado | indicador de estado (en desarrollo) |
| Cierre: giro que reformula la idea + CTA social concreto («envíaselo a…») | guion / metadatos |
| Densidad de voz ~200 ppm con pausas sólo en cambios de bloque | `audio.cjs` (velocidad de voz), guion |
| Subtítulos arriba, 1–3 palabras, palabra clave resaltada | `subtitles` (comprobar soporte de resaltado) |

Pendiente de construir: vista en capas reutilizable, líneas de campo/flujo entre puntos, profundidad de campo, mano sujetando objeto.
