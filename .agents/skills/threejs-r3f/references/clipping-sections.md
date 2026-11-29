# Vistas seccionadas con planos de recorte (técnica a incorporar)

Hoy los cortes se simulan con opacidad y geometría parcial (ver `human-anatomy/references/section-views.md`). Esta es la implementación general recomendada.

## Fundamento (three.js, verificado en la documentación)

- `material.clippingPlanes = [plane]`: se descartan los puntos con distancia con signo **negativa** al plano. Los planos están en espacio mundo.
- Requiere `gl.localClippingEnabled = true` en el renderer. En R3F: `<ThreeCanvas gl={{localClippingEnabled:true}} …>`, o `useThree(s=>s.gl).localClippingEnabled = true` en un efecto.
- `clipIntersection: true` recorta sólo la intersección de varios planos (corte en cuña, “bocado” de 90°).

## Corte animado determinista

```tsx
const plane=useMemo(()=>new THREE.Plane(new THREE.Vector3(-1,0,0),0),[]);
const k=interpolate(frame,[start,start+30],[1.2,0],{extrapolateLeft:'clamp',extrapolateRight:'clamp'});
plane.constant=k;   // el plano avanza: el objeto se “abre” en 1 s
<meshStandardMaterial clippingPlanes={[plane]} side={THREE.DoubleSide}/>
```

Si el plano debe seguir al objeto, transfórmalo con la `matrixWorld` del objeto en cada frame (`plane.applyMatrix4`).

## Tapa del corte (cap)

Sin tapa, el interior se ve hueco. Opciones de menor a mayor coste:
1. **DoubleSide + color interior**: con `side: BackSide` en un segundo material de color tejido, el interior se ve “relleno”. Barato y suficiente a distancia.
2. **Geometría de sección**: si la forma es `organic`, la sección a una X dada es una elipse conocida (`radiusY, radiusZ` interpolados): dibuja esa elipse como una `extrusion` fina en el plano. Es exacto y determinista.
3. **Stencil caps**: render de las caras traseras con stencil y un plano tapa con `stencilFunc NotEqual`. Es la solución general, pero requiere control de `renderOrder` y materiales con `stencilWrite`. Úsalo sólo si 1 y 2 no bastan.

## Contrato propuesto para el motor

`entity.props.section?: {normal:Vec3, offset:number, cap?: 'color'|'ellipse'|'none', capColor?: string}` en `anatomy` y `generated`, animable por track (`section.offset`). Habilita `localClippingEnabled` en `SceneRenderer`. Bounds: el preflight espacial sigue usando los bounds completos (conservador).

Test: captura de dos frames (antes y después del corte) y comprobación de que el número de píxeles del color del tejido aumenta en la región del corte.
