# Lumbar al correr — producción externa (Blender + Manim + FFmpeg)

Director: Claude. Sin el motor Remotion. Vertical 1080×1920, 30 fps, 42,7 s.
Voz (reutilizada, 0 gasto): `out/desktop-4b05ad1a-bd18-4df2-9204-ea454c138e15-33befea5-1787-4413-9c0f-949a46abb0c3/voice.mp3` + `captions.json` (timestamps por palabra).
Salida: `out/lumbar-externo/` (clips en `clips/`, final `video.mp4`). No publicar.

## Estilo
- Fondo azul noche (#0B1220 → #16233A), un único acento ámbar #FBBF24 (fuerza/impacto) y rojo #EF4444 sólo para dolor/sobrecarga; verde #22C55E para la técnica correcta.
- Personaje: humanoide estilizado y amable (formas redondeadas, sin rostro realista), apto para niños. Nada descargado: todo procedural/primitivas en Blender.
- Movimiento siempre: nunca >2 s estático. Cámara con movimiento suave continuo.
- Zona superior (y 180–520 px) reservada para texto-gancho/subtítulos: los sujetos van del centro hacia abajo.

## Plano a plano (tiempos de la voz)
| # | Tiempo | Narración | Plano | Quién |
|---|---|---|---|---|
| S1 | 0,00–4,40 | «¿Te duele la zona lumbar o las rodillas…?» | Corredor en acera de noche, plano 3/4 que se acerca; en cada pisada destello rojo en rodillas y lumbar. Frame 0 ya en carrera. | Blender |
| S2 | 4,40–11,40 | «No es por falta de resistencia… sino por el impacto repetido.» | Gráfica de fuerza en el tiempo: picos que se repiten (contador de zancadas subiendo: ~1.000 por km); tachado sobre «resistencia» y «articulaciones frágiles». | Manim |
| S3 | 11,40–17,25 | «Cada zancada envía una fuerza brusca… columna…» | Vista rayos X de perfil: onda ámbar que sube del pie → rodilla → cadera → lumbar en cada impacto, cámara lenta. | Blender |
| S4 | 17,25–21,95 | «Primero, el pie impacta de forma demasiado agresiva…» | Perfil a ras de suelo: talón muy por delante de la cadera (overstride) a cámara lenta + curva de fuerza con pico de impacto superpuesta (Manim, transparente). | Blender + overlay Manim |
| S5 | 21,95–27,38 | «Segundo, el torso se inclina…lumbar…» | Corredor con tronco hundido/inclinado; músculos lumbares que se encienden en rojo y «tiran»; pequeño ángulo marcado. | Blender |
| S6 | 27,38–32,95 | «Tercero, la falta de amortiguación…» | Analogía muelle: pierna rígida (muelle duro, pico alto en medidor) vs rodilla que flexiona (muelle blando, pico bajo). | Manim |
| S7 | 32,95–38,92 | «…pisada más suave y mantén el tronco firme…» | Mismo corredor corregido: pie bajo la cadera, tronco erguido, core verde, onda de impacto pequeña; medidor de impacto bajando a verde. | Blender (+ medidor Manim) |
| S8 | 38,92–42,72 | «Compártelo con quien…» | Vuelta al encuadre de S1 (final en bucle) con corredor relajado; texto final. | Blender |

## Capas comunes (Manim/FFmpeg)
- Texto-gancho 0–2,5 s: «¿TE DUELE LA LUMBAR AL CORRER?».
- Subtítulos arriba, 1–3 palabras, palabra clave en recuadro ámbar (desde captions.json; tras el texto-gancho).
- SFX y música: procedurales (síntesis con numpy/FFmpeg: whoosh en cortes, golpe sordo en impactos, pop en medidores), música muy baja; voz dominante, −14 LUFS total.

## Contrato entre agentes
- Blender entrega `out/lumbar-externo/clips/S{1,3,4,5,7,8}.mp4` (1080×1920, 30 fps, sin audio, duración exacta del plano + 0,2 s de margen) y `clips/blender-done.json`.
- Manim entrega `clips/S2.mp4`, `clips/S6.mp4`, overlays con alfa (`.mov` qtrle/ProRes 4444 o PNG secuencia) y hace el montaje final cuando exista `blender-done.json`.
