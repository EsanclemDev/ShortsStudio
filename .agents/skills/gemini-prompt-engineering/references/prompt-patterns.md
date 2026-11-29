# Patrones de prompt por rol

## Estructura en capas (para todos los roles)

```
SYSTEM
 1. Rol y objetivo medible        ("Director visual de shorts educativos verticales 1080×1920")
 2. Contrato de salida            ("Devuelve SOLO una instancia JSON … sin markdown")
 3. Mundo cerrado                 (catálogo compacto + enums + reglas del motor: DirectorRules)
 4. Criterios de calidad          (beats de 2–4 s, protagonista, zonas seguras…)
 5. Prohibiciones                 (no inventar props, no cambiar tiempos protegidos, no cifras)
 6. Ejemplo de ESTRUCTURA         (valores ficticios, con la marca "do not copy values")
USER  (JSON)
 {input:…, context:{sources, captions, learning}, feedback?:…, prior?:[…]}
```

Lo estable (capas 1–6) va primero y lo variable al final: mejora la reutilización de la caché de contexto del proveedor y la consistencia.

## Por rol

| Rol | Entrada clave | Salida | Riesgos |
|---|---|---|---|
| script | tema, segundos, evidencia (`research.context`), guía social | `ScriptSchema` (bloques, claims) | cifras inventadas, absolutos causales |
| review | guion + evidencia | narración ajustada | reescribir sin necesidad (cambia el audio) |
| composition | `director-input`, esquemas, catálogo compacto, `engineCapabilities`, learning | `video.json` (escenas) | props inexistentes, tiempos absolutos en entidades |
| optimizer | vídeo actual, issues **de la revisión aceptada**, estrategia, `prior` (3–4) | parche de escenas / `plan.operations` | repetir una estrategia rechazada, tocar escenas sanas |
| editorial | contexto + rúbrica + especificación | categorías `{id, score, reason, evidence[]}` | anclaje a la nota previa, evidencia vacía |
| visual | contact sheet + mapa frame→escena→narración | escenas `{score, issues[{severity, problem, suggestion}]}` | confundir un fondo oscuro intencionado con un defecto |

## Estrategias del optimizador (escalera)

`targeted → restructure → regenerate → components → rethink` (`autonomy-learning.cjs`). Una instrucción por estrategia, más el historial de lo intentado y por qué se rechazó. La estrategia se elige por resultado, no por turno (`creative.next`).

## Ejemplos sin clonación

- Ejemplos con valores neutros (“Opening question.”) y una advertencia explícita.
- Para dar variedad: ejemplos de **estructura** distinta (2–3), no de contenido.
- Nunca un ejemplo con un tema real del canal: el modelo lo copia en otros temas (lo prohíbe la regla 2 de `CLAUDE.md`).

## Técnicas a incorporar

1. **Planificación en dos pasos** para la composición: (a) storyboard compacto por bloque (patrón, protagonista, beats; ~1k tokens) y (b) compilación a `video.json` escena a escena. Reduce el truncado y mejora la coherencia.
2. **Autocrítica con evidencia objetiva**: antes de devolver un parche, el modelo recibe las métricas de `visual-quality/scripts/pixel-metrics.mjs` y del preflight espacial, y debe citar qué métrica corrige.
3. **Generación por escena en paralelo** con contrato de continuidad (paleta, `appearance`, entorno) inyectado como restricción común.
4. **Detección de capacidad ausente**: campo `capabilityGaps:[{need, why, suggestedCapability}]` en la salida del director; se agrega entre producciones para priorizar el trabajo del motor (ver `autonomous-generation/references/engine-roadmap.md`).
