# Materiales e iluminación

## Estado actual

- Presets de material: `src/engine/materials/MaterialPresets.ts` (`plastic, metal, rubber, glass, water, organic, matte, glowing`). Para anatomía, `src/engine/anatomy/AnatomyMaterial.tsx`; para lo microscópico, `src/engine/microscopic/MicroMaterial.tsx`.
- Iluminación: `src/engine/lighting/CinematicLighting.tsx` monta ambient, hemisphere y tres luces: key (direccional `[4,8,5]`, con sombras de 2048), fill (puntual `[-5,3,4]`) y rim (puntual detrás). Intensidades y colores por entorno en `ENVIRONMENT_PRESETS` (`studio`: key 2,2, fill 25, rim 35). También hay `StudioLighting.tsx` y `ContactShadow.tsx`.
- Fondo: domo con shader degradado (`CinematicWorld.tsx`) + suelo con rejilla (`EnvironmentFloor.tsx`) + niebla `fogNear/fogFar`.

## Criterios visuales

| Objetivo | Técnica |
|---|---|
| Separar el sujeto del fondo | rim más intenso que el fill, con color complementario al fondo; fondo 1–2 pasos más oscuro que el sujeto |
| Volumen en lo orgánico | roughness 0,5–0,7 + emissive leve (0,05–0,15) del mismo tono para evitar sombras negras |
| Tejido húmedo o brillante | roughness 0,25–0,35; un specular fuerte da aspecto de plástico, así que contrólalo con la clearcoat de `MeshPhysicalMaterial` (técnica futura) |
| Translucidez (piel sobre órgano, membrana) | opacity 0,25–0,45, `depthWrite=false`, `renderOrder` mayor que el interior |
| Foco de atención | emissive pulsante en el protagonista + bajar la saturación del resto (no apagar la luz global) |
| Peligro o advertencia | entorno `danger` + animación `warning`; no satures todo en rojo, deja un punto neutro de referencia |

Exposición: el detector de píxeles marca `PIXEL_BLACK` si ≥ 98 % del área útil es ≤ 18/255, y `PIXEL_DARK_START` si el primer frame tiene < 55 % del brillo medio de la escena. Las luces nunca deben depender de una rampa temporal que empiece en 0.

## Color

- Paleta por concepto, estable en todo el vídeo: energía amarillo/naranja `#ffb703`, agua `#38bdf8`, sodio violeta `#a78bfa`, sangre `#e63946`, nervio `#ffd166`, músculo `#d1495b`, tendón `#f1e9da`, grasa `#ffe8a3`, peligro `#ff3b30`.
- Contraste de luminancia sujeto/fondo ≥ 3:1 en la zona del sujeto (se puede medir con `visual-quality/scripts/pixel-metrics.mjs`).

## Técnicas a incorporar

1. **`MeshPhysicalMaterial`** con `transmission`, `thickness` y `clearcoat` para vidrio, líquidos y tejido húmedo. Es más caro: limítalo a 1–2 objetos por escena.
2. **Subsurface aproximado**: fresnel en `onBeforeCompile` (rim interno del color del tejido). Da aspecto de piel u órgano sin texturas.
3. **Texturas procedurales en shader**: estrías musculares (seno sobre la coordenada del eje de la fibra), alvéolos (Voronoi), vasos (ruido de dominio deformado). Todas sembradas y deterministas.
4. **Postprocesado** (`@react-three/postprocessing` ya instalado): Bloom selectivo para señales nerviosas o energía, Vignette suave y DepthOfField para rack focus. Comprueba el determinismo en dos capturas y el coste del render; evita efectos temporales (TAA, motion blur acumulativo).
5. **Iluminación motivada por la narración**: la key light cambia de color o intensidad con un beat (descubrimiento = calentar la key). Siempre como track sobre una prop existente.
6. **Environment map procedural**: `PMREMGenerator` sobre una escena simple de gradiente (sin HDRI externos) para reflejos coherentes en metales y vidrio.
