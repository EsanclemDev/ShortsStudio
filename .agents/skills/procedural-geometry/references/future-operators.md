# Operadores geométricos que podemos incorporar

Cada operador se propone como **nuevo tipo de geometría** en `ComponentSchema.ts` + `AdvancedGeometry.ts` + bounds en `SpatialBounds.ts` + smoke. Todos deterministas, sin assets. Orden recomendado por impacto y coste.

| # | Operador | Contrato propuesto | Implementación three | Qué desbloquea |
|---|---|---|---|---|
| 1 | **lathe** (revolución) | `{type:'lathe', profile:[[r,y]...] (3–64), segments?:8–64}` | `LatheGeometry(points.map(Vector2))` | botellas, vasos, huesos, frutas, órganos con simetría radial en una pieza |
| 2 | **sweep** (tubo de radio variable) | `{type:'sweep', points:[vec3], radii:[r] (mismo largo), closed?:bool}` | curva Catmull-Rom; anillos orientados con frames de Frenet (`curve.computeFrenetFrames`); radio interpolado | vasos que se estrechan, músculos fusiformes, intestino, cola, dedos |
| 3 | **mirror / symmetry** | campo de componente `symmetry:{axis:'x', suffix:['-l','-r']}` | duplicar partes con escala −1 en el eje e invertir el winding | humanoides, pares de órganos (riñones, pulmones), mitad de presupuesto |
| 4 | **array / radial repeat** | `repeat:{count, offset:vec3 \| radial:{axis,radius}}` sobre una parte | instanciar transformaciones | fibras musculares, dientes de engranaje, alvéolos, vellosidades, escaleras |
| 5 | **deformer** (bend / twist / taper) | `deform:[{type:'bend',axis,angle},{type:'taper',axis,from,to}]` sobre una parte | desplazamiento de vértices en CPU, determinista | colmillos, cuernos, tubos con giro, hojas curvadas |
| 6 | **noise displacement** | `surface:{noise:{seed, amplitude ≤0.1, frequency}}` | ruido de valor o simplex sembrado (implementación propia, sin `Math.random`) | superficie de órganos, rocas, corteza cerebral sin malla manual |
| 7 | **metaballs / SDF** | `{type:'blob', spheres:[{c,r}], resolution:16–48}` | marching cubes sobre la suma de campos (precálculo en `useMemo`) | órganos fusionados, células en división, gotas que se unen |
| 8 | **shell** (corte con grosor) | `{shell:{thickness, cut:{plane}}}` | duplicar la superficie hacia dentro con normales invertidas + tapa del corte | cortes anatómicos con pared visible (ver `human-anatomy/references/section-views.md`) |
| 9 | **subdivision** | `smooth:1–2` sobre `mesh` | Loop o Catmull-Clark simple | mallas IA más orgánicas con pocos vértices |
| 10 | **text-free icon extrusion library** | biblioteca de outlines paramétricos (flecha, corazón, gota, rayo, check) | funciones puras que generan `outline` | iconografía consistente sin fuentes ni SVG externos |

## Reglas de diseño para cualquier operador nuevo

- Parámetros acotados en Zod (límites de vértices: lo generado debe quedar ≲ 20k triángulos por componente).
- Bounds calculables analíticamente o desde la geometría generada (`computeBoundingBox`).
- `useMemo` por parámetros + `dispose()` al desmontar (ver `threejs-r3f`).
- Sin estado entre frames: la deformación animada se expresa como función de `t`, no como acumulación.
- Documenta el operador en el catálogo con un ejemplo mínimo para la IA.
