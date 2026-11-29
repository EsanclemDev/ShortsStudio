# Anatomía vinculada a articulaciones

Objetivo: músculos, tendones, huesos, nervios y vasos que **se mueven con el rig** y explican qué ocurre dentro del cuerpo durante una acción (flexión del codo → el bíceps se acorta y engrosa).

## Modelo general: estructura entre anclajes

Cada estructura blanda se define por anclajes en puntos del rig, no por coordenadas fijas:

```
muscle {
  origin:   {point:'right-shoulder', offset:[0,-0.05,0.04]},
  insertion:{point:'right-elbow',    offset:[0, 0.02,0.05], along:0.12},  // a 12 % del antebrazo
  restLength: |insertion − origin| en la pose neutra,
  belly: {radius:0.07, position:0.45}   // vientre muscular en 0..1 del recorrido
}
```

En cada frame:
1. `O`, `I` = anclajes resueltos con la pose actual (puntos del rig + offset en el marco local del segmento).
2. `L = |I − O|`; razón de acortamiento `r = L / restLength`.
3. Geometría: `organic` (o el futuro `sweep`) del eje O → I con radio del vientre `belly.radius / √r` (conservación de volumen: corto implica grueso).
4. Tendones: los extremos (8–12 % del recorrido) en color tendón y radio fijo.

En la vía constructiva **hoy** se puede aproximar: el segmento del músculo como `segment` entre dos puntos auxiliares que son hijos de los segmentos óseos (links con longitud corta desde el hueso), y el engrosamiento con poses que cambian su `radius`, si el compilador lo admite, o con la escala de una pieza `joint` en el vientre.

## Pares agonista–antagonista (a mostrar juntos cuando se explica un movimiento)

| Movimiento | Agonista (se acorta) | Antagonista (se alarga) | Anclajes aproximados |
|---|---|---|---|
| Flexión del codo | bíceps braquial | tríceps | hombro (anterior) → radio proximal / hombro (posterior) → olécranon |
| Extensión de la rodilla | cuádriceps | isquiotibiales | pelvis/fémur anterior → tibia (por la rótula) / isquion → tibia posterior |
| Flexión plantar | gemelos (gastrocnemio) | tibial anterior | fémur distal posterior → calcáneo (Aquiles) / tibia anterior → pie |
| Flexión de la cadera | psoas-ilíaco | glúteo mayor | columna lumbar → fémur medial / pelvis posterior → fémur posterior |

## Huesos

Segmento rígido entre articulaciones (`segment` existente), un poco más fino que el miembro. Las epífisis son `joint` más anchos. Para vistas de “rayos X”, piel y músculo con opacity 0,25 y hueso opaco.

## Nervios y vasos a lo largo de extremidades

`tube` cuyos puntos de control son anclajes del rig con offsets: por ejemplo, el nervio ciático = pelvis posterior → detrás de la rodilla → bifurcación tibial/peroneo. Recalcula los puntos con la pose, de modo que el nervio se curva con la rodilla. Para comunicar compresión, reduce el radio en el punto comprimido, añade un brillo `warning` y cambia el color de la señal.

## Señal nerviosa

Una esfera emisiva (o 3–5 en tren) que recorre la curva del nervio con el parámetro `u(t)` (`procedural-animation/references/procedural-techniques.md` §4). Velocidad divulgativa: recorre el nervio visible en 0,6–1,2 s (la real es instantánea a esta escala; se ralentiza para que se vea).

## Contrato propuesto para el motor

`generated.props.attach?: {entity:'host', anchors:{origin:'right-shoulder', insertion:'right-elbow'}}`: el componente se deforma o reposiciona según la pose del `character` host en cada frame. Exige que `CartoonCharacter3D` exponga una función pura `jointPositions(props, t)` (la misma que usa para dibujarse). Esta es la pieza que convierte al presentador en un modelo anatómico animable.
