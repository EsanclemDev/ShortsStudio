# Vistas seccionadas y capas

## Cuándo usar qué

| Objetivo narrativo | Técnica | Disponible hoy |
|---|---|---|
| “Dentro del cuerpo está…” (situar un órgano) | Silueta del cuerpo translúcida (opacity 0,2–0,3) + órgano opaco con rim | sí (opacity en `anatomy` y componentes) |
| “Por dentro el órgano tiene…” (estructura interna) | Corte del órgano por la mitad con su cara interna visible | parcial: componente con media geometría + `extrusion` como cara de corte |
| “El nervio está rodeado de…” | **Sección transversal** del miembro: anillos concéntricos (piel, grasa, músculo, hueso) con el nervio y los vasos como discos | sí: `extrusion` circulares apiladas en Z con profundidades distintas, o `cylinder` concéntricos |
| Abrir progresivamente | Plano de recorte animado | no: `threejs-r3f/references/clipping-sections.md` |
| Capas que se retiran (piel → músculo → hueso) | Opacidad escalonada en el tiempo (stagger de 0,3–0,5 s por capa) | sí: tracks de `opacity` |

## Receta: sección transversal de muslo (≈ 10 partes)

Vista frontal de un disco, con la cámara perpendicular a él:
1. Piel: `cylinder` r 1,0 h 0,12, color piel.
2. Grasa subcutánea: `cylinder` r 0,93 h 0,13.
3. Fascia: `torus` r 0,82 tube 0,012.
4. Grupos musculares: 3–4 sectores con `extrusion` (outline en forma de cuña con arco de 8–10 puntos), h 0,14, en tonos de músculo ligeramente distintos.
5. Fémur: `cylinder` r 0,18 h 0,15 (hueso) + médula `cylinder` r 0,08 h 0,16.
6. Nervio ciático: `cylinder` r 0,07 h 0,16 en la cara posterior, color nervio, con 3 fascículos como `sphere` r 0,025 en su cara visible.
7. Arteria y vena femorales: `cylinder` r 0,05 en la cara anteromedial.
Cada capa sobresale ≈ 0,01 en Z respecto a la anterior para evitar z-fighting y leerse como relieve.

## Receta: corte de órgano hueco (estómago)

- Mitad posterior del `organic` (anillos con radio completo) y mitad anterior omitida: anillos con `radiusZ` mínimo, o una malla de media cáscara.
- Pared: un segundo `organic` interior un 8 % más pequeño, color mucosa, que se ve por la abertura.
- Contenido: `liquid` (`gastric`) o partículas dentro.
- Borde del corte: `torus` fino del color de la pared para dar grosor.

## Transición al interior (journey)

Cuerpo completo → zoom a la región (1–1,5 s) → la piel se desvanece (0,5 s) → el órgano se ilumina (rim + emissive) → corte o sección. Puedes usar `anatomicalJourney` o tracks de cámara y opacidad. Nunca un corte brusco de “persona” a “órgano flotante en la nada” sin contexto.

## Errores frecuentes

- Corte sin cara interior: se ve hueco o con las caras traseras negras.
- Capas con la misma profundidad: z-fighting y parpadeo.
- Exceso de capas translúcidas superpuestas: barro visual. Máximo 2 translúcidas sobre el protagonista.
- Sección con proporciones arbitrarias (hueso del tamaño del muslo).
