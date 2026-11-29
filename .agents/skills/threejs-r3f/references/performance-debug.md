# Rendimiento y diagnóstico

## Presupuestos orientativos por escena (render con concurrencia 2 en Windows/ANGLE)

- ≤ 150k triángulos visibles; ≤ 60 draw calls (usa instancing por encima de ~30 objetos iguales).
- 1 luz con sombra (la key). Las sombras de luces puntuales cuestan 6 pasadas cada una.
- ≤ 2 materiales transparentes superpuestos en profundidad sobre el sujeto.
- Partículas: hasta ~2000 instancias con una geometría simple (esfera de 8×6).

## Síntomas → causa

| Síntoma | Causa probable | Comprobación |
|---|---|---|
| Dos capturas del mismo frame difieren | `Math.random`, `Date.now`, `useFrame` o estado acumulado | `grep -rnE "useFrame\|Math\.random\|Date\.now\|performance\.now" src` |
| Frame negro o vacío en el render, correcto en Studio | Excepción en un componente (Zod) o contexto WebGL perdido | consola de Studio (Playwright `browser_console_messages`), log de `remotion render` |
| Objeto desaparece al acercar la cámara | `near` (0,1) o `frustumCulled` con bounds obsoletos | `computeBoundingSphere()` o `frustumCulled={false}` |
| Parpadeo entre capas | z-fighting o transparencia sin orden | separa ≥ 0,005 unidades; `renderOrder` |
| Render muy lento | geometrías recreadas por frame | memoiza según los parámetros, no según `frame` |
| Colores lavados en el shader propio | falta `colorspace_fragment` | includes de tonemapping y colorspace |

## Inspección en vivo

1. `npm run dev` en segundo plano.
2. Playwright → `http://localhost:3000` → composición `ConfigurableVideo` con las props de la producción.
3. `browser_console_messages` para ver errores de Zod (`Missing property`, `invalid_union`) o de WebGL.
4. `browser_take_screenshot` en los frames clave. Cierra el servidor al terminar.
