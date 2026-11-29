# Técnicas por primitiva

Implementación en `src/engine/components/AdvancedGeometry.ts` y `SpatialBounds.ts → partGeometry`.

## Tabla de decisión

| Forma | Primitiva | Notas |
|---|---|---|
| Esfera, articulación, célula, gota | `sphere {radius}` | 32×24 segmentos |
| Ladrillo, apoyo, pantalla, cubo de azúcar | `box {size}` | combínalo con un `extrusion` biselado si necesita esquinas suaves |
| Botella, lata, vaso, hueso largo, columna | `cylinder {radiusTop, radiusBottom, height}` | `radiusTop≠radiusBottom` para conos y troncos |
| Extremidad, píldora, dedo, bacteria | `capsule {radius, length}` | `length` excluye los casquetes |
| Anillo, tapón con rosca, válvula, donut | `torus {radius, tube}` | |
| Órgano, músculo, riñón, estómago, fruta irregular | `organic {rings[3..16]}` | ver abajo |
| Silueta plana con espesor: hoja, flecha, logo procedural, corte transversal | `extrusion {outline[3..64], depth, bevel}` | polígono simple en XY, profundidad en Z, centrado en Z |
| Nervio, vaso, intestino, cable, tráquea | `tube {points[2..32], radius}` | Catmull-Rom con 64 segmentos y 12 radiales, radio constante |
| Lo que no encaja en lo anterior | `mesh {vertices ≤1024, triangles ≤2048}` | último recurso; triángulos CCW vistos desde fuera |

## Superficie orgánica (`organic`)

Barrido de elipses a lo largo de una curva Catmull-Rom (tensión 0,35):
- Cada anillo `{x,y,z,radiusY,radiusZ}` define el centro y los radios de una sección **perpendicular a X**.
- Anillos extremos pequeños (≈ 10–20 % del radio máximo) para cerrar la forma sin pinchos.
- Radios que varían suavemente: un salto > 40 % entre anillos consecutivos produce pliegues.
- Para curvar el órgano, desplaza `y/z` de los centros (estómago en forma de J: centros en arco).
- `radiusY ≠ radiusZ` aplana la sección: riñón, hígado, músculo plano.

Ejemplo de riñón (7 anillos, eje X):
```json
{"type":"organic","rings":[
 {"x":-1.0,"y":0.00,"z":0,"radiusY":0.12,"radiusZ":0.10},
 {"x":-0.8,"y":0.18,"z":0,"radiusY":0.45,"radiusZ":0.32},
 {"x":-0.4,"y":0.28,"z":0,"radiusY":0.62,"radiusZ":0.40},
 {"x": 0.0,"y":0.20,"z":0,"radiusY":0.50,"radiusZ":0.38},
 {"x": 0.4,"y":0.28,"z":0,"radiusY":0.62,"radiusZ":0.40},
 {"x": 0.8,"y":0.18,"z":0,"radiusY":0.45,"radiusZ":0.32},
 {"x": 1.0,"y":0.00,"z":0,"radiusY":0.12,"radiusZ":0.10}]}
```
La cintura central más estrecha y desplazada sugiere el hilio. Rótalo en el componente para orientar el eje largo en vertical.

## Extrusión

- `outline` en sentido antihorario, sin autointersecciones; ≤ 64 vértices. Aproxima los arcos con 8–12 puntos.
- `bevel` 0,02–0,08 suaviza los bordes y capta la luz rim. Más de 0,2 deforma siluetas pequeñas.
- Uso clave: **secciones transversales** (corte de músculo, nervio con fascículos), con la extrusión como “rebanada” del objeto. Ver `human-anatomy/references/section-views.md`.

## Tubo

- 2–32 puntos de control; la curva pasa por ellos. Para curvas suaves basta con 4–8 puntos.
- Radio constante: para un vaso que se estrecha, encadena 2–3 tubos de radio decreciente que compartan el punto extremo, o usa `organic` si el eje es casi recto.
- Ramificaciones (árbol bronquial, dendritas): un tubo por rama que empieza en un punto del tubo padre.

## Malla explícita

- Vértices ≤ 1024 y triángulos ≤ 2048. Índices base 0, orientados hacia fuera.
- Útil para facetas estilizadas (cristales, moléculas poliédricas) y planos con forma (membrana).
- No hay normales personalizadas: el sombreado es el que calcula three. Evita las mallas muy densas generadas por la IA, porque son frágiles.

## Jerarquía y transformaciones

- `parentId` encadena transformaciones locales: compón objetos articulables (tapa sobre bote) para animarlos por partes.
- Rotaciones en radianes, orden Euler XYZ (three por defecto).
- La normalización de entidad (`normalization {scale, offset}`) se aplica sobre los bounds **en movimiento** si hay animación: un brazo que se estira hace que el objeto en reposo se vea más pequeño. Tenlo en cuenta al decidir la amplitud.

## Materiales en componentes

`roughness` 0,6 y `metalness` 0 por defecto. Orgánico: rough 0,55–0,7. Plástico: 0,3–0,4. Metal: metalness 0,8 y rough 0,3. Vidrio o líquido: opacity 0,25–0,75 (añade una pieza interior opaca para que se lea el volumen). Detalle en `threejs-r3f/references/materials-lighting.md`.
