# Iluminación motivada y entornos

## Entornos actuales

`studio, medical, microscopic, danger, healthy, dark, gym` (`ENVIRONMENT_PRESETS`): background, horizon, floor, rejilla, niebla y colores e intensidades de key, fill y rim. El domo es un degradado por shader y `gym` añade geometría propia (`environments/gym/`). `presentation:'clean'` simplifica el fondo.

## Esquema de luz por intención

| Intención | Key | Fill | Rim | Entorno |
|---|---|---|---|---|
| Explicación neutra | blanca, alta 45° | fría, 30–40 % | cian | studio / medical |
| Interior del cuerpo | cálida y suave | rosada | magenta o cian | medical |
| Microscópico | baja | violeta | lila intenso | microscopic |
| Peligro | roja, contraste alto | muy baja | roja | danger |
| Beneficio o salud | cálida | verde suave | blanca | healthy |
| Revelación | sube de intensidad +30 % en 0,5 s en el beat | — | — | — |

Nunca: escena con una sola luz tenue sobre fondo negro (lo detecta `PIXEL_BLACK`) ni una rampa de luz que empiece en 0 en el frame inicial.

## Generación procedural de entornos (a incorporar)

Objetivo: escenarios con identidad sin assets ni código por vídeo. Un generador = una función pura `(preset, seed, bounds del sujeto) → lista de props`.

1. **Gramática de espacios**: suelo + 0–3 planos de pared + mobiliario genérico (mesa, silla, estantería, banco de gimnasio, camilla) a partir de primitivas y extrusiones, situados con una semilla fuera del cono de cámara del sujeto.
2. **Scatter determinista**: Poisson-disk con semilla para repartir props (pesas, plantas abstractas, frascos) sin solapes y con distancia mínima al sujeto (≥ 1,5 × radio).
3. **Profundidad atmosférica**: niebla + props del fondo con -40 % de saturación y luminancia; desenfoque opcional (DoF).
4. **Fondos de escala**: celular (membranas como planos curvos translúcidos y partículas lentas), tejido (fibras paralelas desenfocadas), vascular (túnel `tube` con el radio grande y la cámara dentro).
5. **Coherencia por vídeo**: el mismo `seed` de entorno en todas las escenas del mismo espacio. Si el entorno cambia, que sea porque cambia el lugar narrativo.

Contrato propuesto: `scene.environmentOptions?: {seed, density: 0..1, props?: ['bench','table',...], palette?: string}`. El generador se ejecuta en `CinematicWorld` y aporta bounds a `SceneComposer` para evitar oclusiones.
