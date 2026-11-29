# Suplemento: tipografía cinética, captions y contadores (añadido 2026-11-28)

> Suplemento identificado. Técnicas observadas en el registro de Remocn (MIT, commit f6aee745), redactadas de nuevo. **No se copió código**: Remocn carga fuentes de Google (`@remotion/google-fonts`), usa estado de React y alias propios (`@/lib/remocn`), incompatibles con la regla de no assets externos. Ver `docs/agent-pack-inventory.md`.

## Patrones útiles para Shorts de salud

El motor ya tiene estilos `karaoke`, `highlight` y `pop` en `src/engine/subtitles/SubtitleTypes.ts`; el resto de la tabla son técnicas nuevas.

| Patrón | Para qué | Implementación determinista |
|---|---|---|
| Palabra activa (karaoke/pop) | seguir la voz palabra a palabra | índice de palabra = la última caption con `start ≤ frame/fps`; escala `spring` 1→1.12→1 en 6–8 f sólo en la activa |
| Caja de resaltado deslizante | marcar término clave ("cortisol", "insulina") | rectángulo cuyo `x/width` interpola entre las cajas medidas de dos palabras |
| Atenuar ya dicho | foco en lo que se dice ahora | opacidad 0.55 para palabras pasadas, 1 para activa y siguientes |
| Contador que sube | cifras ("70 % del agua", "100 000 km de vasos") | `Math.round(interpolate(frame,[a,b],[0,n],{easing}))`, ancho fijo con `fontVariantNumeric:'tabular-nums'` para que no tiemble |
| Barra/anillo de progreso | comparaciones y dosis | `strokeDashoffset` o `scaleX` interpolado; asentamiento antes del corte |
| Construcción centrada de palabra | hook de 1–3 palabras | letras con stagger 2–3 f desde el centro, sin desplazar el bloque |

## Reglas

- Fuentes: sólo las ya del proyecto/sistema; nada de cargar fuentes descargadas.
- Todo depende de `useCurrentFrame()`; sin `useState`/`useEffect` para medir texto en cada frame (medir una vez con `delayRender` si hace falta).
- Respetar zona segura inferior y la legibilidad mínima de `short-form-content`.
- Una sola animación de texto protagonista por beat; no competir con la acción del personaje.
