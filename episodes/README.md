# Episodios con clips de Kling

Flujo para montar un episodio de una serie a partir de un guion por planos y un clip de Kling por plano.

1. **Guion** (`episodes/<serie>/<episodio>.json`, esquema `src/engine/episode/EpisodeSchema.ts`): personajes, localización, reglas y planos en orden. Cada plano lleva duración, encuadre, cámara, acción y, si hay, la frase (`dialogue`). Ejemplo: `los-obsoletos/ep01-la-mandibula.json`.
2. **Prompts de Kling**: `npm run episode:prompts -- episodes/los-obsoletos/ep01-la-mandibula.json` escribe `out/episodes/<id>/kling-prompts.md`, con un prompt por plano que repite las fichas de los personajes y la localización.
3. **Kling**: genera cada plano con las mismas imágenes de referencia y guárdalo en una carpeta como `plano-01.mp4`, `plano-02.mp4`, etc. (o el nombre que diga `clip`).
4. **Montaje**: `npm run episode:build -- episodes/los-obsoletos/ep01-la-mandibula.json <carpeta-de-clips>` comprueba los clips y las voces y escribe `out/episodes/<id>/edit.json`.
5. **Render**: `npx remotion render Episode out/episodes/<id>/<id>.mp4 --props=out/episodes/<id>/edit.json`. También se puede abrir la composición `Episode` en `npm run dev`.
6. **Publicar** con los comandos `social:*` que ya existen.

## Reglas del montaje

- Cada plano usa `duration` segundos del clip, empezando en `clipStart` (0 por defecto). Si el clip es más corto, el montaje falla.
- Transición de entrada por plano: `cut` (por defecto), `crossfade` (se solapa con el anterior) o `flash` (destello blanco).
- Voz: si `dialogue.audio` apunta a una toma (por ejemplo de ElevenLabs), suena desde `offset` (0,15 s por defecto) y el sonido del clip se silencia. Sin `audio`, se mantiene el sonido de Kling. `clipAudio` lo fuerza en un sentido u otro.
- La voz nunca se acelera: si `offset + duración de la voz + 0,15 s` no cabe en el plano, el guion no valida.
- `screenReplace` describe el cambio de contenido de una pantalla (seguimiento + plan de segmentos). Cuando el clip ya está procesado, `screenReplace.output` apunta al resultado y el montaje usa ese archivo en lugar del clip original.
