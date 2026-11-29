# Matemática de encuadre

## Campos de visión

- Vertical: `fovV = 40°` → `tan(fovV/2) = 0,364`.
- Horizontal efectivo con aspecto 1080/1920 = 0,5625: `tan(fovH/2) = 0,364 × 0,5625 = 0,205` → `fovH ≈ 23,1°`.
- **En vertical, el límite casi siempre es el ancho.**

## Distancia para encuadrar un objeto

Con altura visible `h` y anchura `w`, y una ocupación deseada `k` (wide 0,68, medium 0,82, detail 0,92):
```
d_v = (h / k) / (2 · 0,364)
d_h = (w / k) / (2 · 0,205)
d   = max(d_v, d_h) + profundidad/2
```
Personaje de pie (h ≈ 1,25, w ≈ 0,92 con los brazos), plano wide: `d_v = 2,52`, `d_h = 3,30` ⇒ d ≈ 3,4 u.

Versión conservadora con una esfera envolvente de radio `r` (la que usa `construction-framing.cjs`): `half = atan(0,364 × 0,5625)`, `d = max(3, r / sin(0,9 · half))`, y la cámara en dirección `[3, 0,95, 6]` normalizada desde el centro. Si `d` excede el plano lejano, se escala el modelo (`scale = min(1, 20/d)`).

## Bounds en movimiento

Encuadra con la unión de los bounds en todos los instantes (muestreo: `SceneComposer.times`, hasta 15 muestras/s + todos los keyframes). Encuadrar con los bounds en reposo es la causa nº 1 de las extremidades recortadas en acciones.

## Zonas seguras (1080×1920)

| Zona | Píxeles | Uso |
|---|---|---|
| Superior | 0–190 (10 %) | UI de la plataforma; sin información |
| Centro | 190–1610 | sujeto y etiquetas |
| Inferior | 1610–1920 (16 %) | subtítulos (por defecto `bottom 350px`) y botones |
| Derecha | 950–1080 (12 %) | botones de like y comentarios; sin texto |

Proyección de un punto 3D a píxeles para comprobarlo: `p_ndc = P·V·p`; `px = (x_ndc+1)/2 · 1080`, `py = (1 − y_ndc)/2 · 1920`.

## Look room y dirección

- Un sujeto que mira o se mueve hacia un lado tiene el 60 % del espacio horizontal libre hacia ese lado.
- En el plano del presentador + órgano: el presentador en un tercio lateral y el órgano en el opuesto, sin solaparse con la cara (margen ≥ 0,15 de la altura del encuadre entre los bounds proyectados).

## Ángulos

| Ángulo | Dirección | Lectura |
|---|---|---|
| front | `[0, .12, 1]` | claridad, explicación |
| three-quarter | `[.65, .2, 1]` | volumen; por defecto para objetos 3D |
| side | `[1, .12, 0]` | perfil de un movimiento (sentadilla, postura) |
| high | `[.5, 1, .9]` | mapa, disposición, vulnerabilidad |
