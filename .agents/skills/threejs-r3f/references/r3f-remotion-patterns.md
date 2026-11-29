# Patrones de componente

## Esqueleto determinista

```tsx
import React,{useMemo,useEffect} from 'react';
import * as THREE from 'three';
import {useCurrentFrame,useVideoConfig,interpolate,Easing} from 'remotion';

export const Pulse:React.FC<{position?:[number,number,number];color?:string;startFrame?:number;speed?:number}>=
({position=[0,1,0],color='#ff4d6d',startFrame=0,speed=1})=>{
  const frame=useCurrentFrame(),{fps}=useVideoConfig();
  const t=Math.max(0,(frame-startFrame)/fps)*speed;           // tiempo local en segundos
  const geometry=useMemo(()=>new THREE.SphereGeometry(.5,32,24),[]);
  useEffect(()=>()=>geometry.dispose(),[geometry]);           // liberar GPU
  const s=1+.12*Math.max(0,Math.sin(t*Math.PI*2));             // función pura de t
  const appear=interpolate(frame-startFrame,[0,12],[0,1],{extrapolateLeft:'clamp',extrapolateRight:'clamp',easing:Easing.out(Easing.cubic)});
  return <mesh geometry={geometry} position={position} scale={s*appear}>
    <meshStandardMaterial color={color} roughness={.55} emissive={color} emissiveIntensity={.15+.35*(s-1)/.12}/>
  </mesh>;
};
```

Claves:
- `t` se deriva de `frame`; ninguna variable acumula estado entre renders.
- Geometrías y materiales caros, en `useMemo` según sus parámetros reales, más `dispose` al desmontar.
- Sin `startFrame`, el componente empieza en el frame 0 de su `Sequence` (`EntityRenderer` ya desplaza por `entity.start`).

## InstancedMesh (partículas, fibras, moléculas)

```tsx
const mesh=useRef<THREE.InstancedMesh>(null);const dummy=useMemo(()=>new THREE.Object3D(),[]);
const invalidate=useThree(s=>s.invalidate);
useLayoutEffect(()=>{const m=mesh.current;if(!m)return;
  for(let i=0;i<count;i++){const p=pose(data[i],t);dummy.position.set(p.x,p.y,p.z);dummy.scale.setScalar(p.scale);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);}
  m.instanceMatrix.needsUpdate=true;m.computeBoundingSphere();invalidate();},[t]);
<instancedMesh ref={mesh} args={[geometry,material,count]} frustumCulled={false}/>
```

- `setMatrixAt` necesita `instanceMatrix.needsUpdate = true`. Los bounds de instancias no se recalculan solos: recalcula o usa `frustumCulled={false}`.
- Colores por instancia: `setColorAt` + `instanceColor.needsUpdate = true`.
- `data` (posición base, fase, velocidad) en `useMemo` con `createRandom(seed)`.

## Uniforms de shader por frame

```tsx
const uniforms=useMemo(()=>({uTime:{value:0},uColor:{value:new THREE.Color(color)}}),[color]);
uniforms.uTime.value=t;   // asignación síncrona en render: válida porque el render es por frame
```

Incluye `#include <tonemapping_fragment>` y `#include <colorspace_fragment>` al final del fragment shader para que el color coincida con los `MeshStandardMaterial` (lo hace `CinematicWorld.tsx`).

## Capas world y screen

`ENTITY_REGISTRY` separa `world` (dentro del `ThreeCanvas`) de `screen` (HTML encima). Texto largo, contadores y medidores van en `screen`: son nítidos y no los afecta la luz. Las etiquetas ancladas a un punto 3D (`AnatomyLabel`) proyectan la posición. Comprueba que no caen en la zona de subtítulos.

## Errores típicos

- Crear `new THREE.Vector3()` dentro de un bucle de 1000 instancias en cada frame: usa objetos temporales memoizados.
- Animar con `useState` + `setInterval`: no es determinista y Remotion no lo captura.
- Usar `key={frame}`: remonta todo el árbol en cada frame, pierde la memoización y hace fugas de GPU.
- `transparent` sin `depthWrite={false}` en capas superpuestas: artefactos de orden. Ordena con `renderOrder`.
