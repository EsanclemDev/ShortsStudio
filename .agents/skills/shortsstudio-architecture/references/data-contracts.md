# Contratos de datos

## video.json mínimo válido

```json
{
  "schemaVersion": 1, "id": "example", "title": "Ejemplo",
  "fps": 30, "width": 1080, "height": 1920, "duration": 6,
  "audio": {"voice": {"src": "audio/director/example/voice.mp3"}},
  "subtitles": {"src": "audio/director/example/captions.json", "style": "highlight", "wordsPerGroup": 3},
  "scenes": [
    {
      "id": "scene-1", "start": 0, "end": 3, "environment": "studio",
      "camera": {"position": [0, 1.6, 6], "lookAt": [0, 1.1, 0],
                 "tracks": [{"property": "position", "keyframes": [
                   {"time": 0, "value": [0, 1.6, 6]},
                   {"time": 3, "value": [0, 1.4, 4.8], "easing": "easeInOut"}]}]},
      "entities": [
        {"id": "host", "type": "character",
         "props": {"visualStyle": "cartoon3d", "position": [0, 0, 0], "action": "explain", "facing": 0},
         "tracks": [{"property": "facing", "keyframes": [{"time": 0, "value": 0}, {"time": 3, "value": 0.4}]}]}
      ]
    },
    {
      "id": "scene-2", "start": 3, "end": 6, "environment": "medical",
      "transition": {"type": "cut"},
      "entities": [
        {"id": "heart", "type": "anatomy",
         "props": {"type": "heart", "animation": "heartbeat", "position": [0, 1.4, 0], "scale": 1.2}}
      ]
    }
  ]
}
```

Reglas:
- Las escenas son contiguas: `scenes[i].start === scenes[i-1].end` (tolerancia de 1 frame). Un hueco o solapamiento da `SCENE_BOUNDARY`.
- `entity.start/end` es opcional y relativo a la escena; por defecto, la escena entera.
- Keyframes con tiempo estrictamente creciente (`TrackSchema.superRefine`).
- `track.property` admite rutas con punto (`appearance.shirtColor`), pero la prop debe existir en `props`.
- `facing`, `expression`, `handTarget` y las acciones articuladas exigen `visualStyle: "cartoon3d"`.

## Entidad generada

```json
{"id": "fiber", "type": "generated",
 "props": {"componentId": "skeletal-muscle-fascicle", "version": 1, "animationId": "contract",
           "position": [0, 1.2, 0], "scale": 1}}
```

`component` y `animation` se inyectan desde el catálogo (`assets/components/<id>/`) en la preparación. `normalization` lo calcula `SceneComposer.local` (escala a tamaño 2 y centrado).

## Parche de escenas (optimizador / local-visual-repair)

```json
{"schemaVersion": 1, "videoId": "<video.id>", "scenes": [ /* escenas completas sustituidas por id */ ], "assets": []}
```

El parche reemplaza escenas completas por `id`; nunca cambia `start/end` protegidos por el audio. Se aplica con `tools/manual/apply-patch.ts` o desde Director, que antes guarda un backup en `out/<id>/backups/<uuid>`.

## director-input.json

`{narration, blocks:[{role:'hook'|'explanation'|'takeaway', narration, visualIntent}], captions:[{text,startMs,endMs}…]}`. Los `captions` son la fuente de la sincronía voz–imagen (ver `visual-storytelling`).

## Carpeta de producción

Mapa completo en `CLAUDE.md`. Recuerda:
- Una carpeta con `*-publication.json` es inmutable.
- `visual-quality-<uuid>/` y `quality-history/` son historial: no se borran.
- `resource-review.json → folder` indica qué captura visual es la vigente.
