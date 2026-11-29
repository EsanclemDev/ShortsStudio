# Plantillas de tests

Estilo del repo: `node:test` + `node:assert/strict`, un archivo `desktop/<módulo>.test.cjs`, tests cortos con nombre descriptivo (ver `desktop/construction-angles.test.cjs`).

## Contrato o esquema (TS, vía smoke con tsx)

```ts
// tools/ai/<capacidad>-smoke.ts  → añadir el nombre al array `tests` de tools/check.mjs
import assert from 'node:assert/strict';
import {validateVideo} from '../../src/engine/director/VideoValidator';
const base=(entity:object)=>({schemaVersion:1,id:'t',title:'t',fps:30,width:1080,height:1920,duration:2,
  scenes:[{id:'s',start:0,end:2,environment:'studio',entities:[entity]}]});
assert.doesNotThrow(()=>validateVideo(base({id:'h',type:'character',props:{visualStyle:'cartoon3d',action:'sitCrossLegged'}})));
assert.throws(()=>validateVideo(base({id:'h',type:'character',props:{action:'sitCrossLegged'}})), /cartoon3d/);
console.log('ok');
```

## Pose / IK (CJS)

```js
test('two-bone keeps lengths and reaches target within tolerance',()=>{
  const s=recipe();const p=resolve(s);
  for(const pose of p.poses)for(const l of s.rig.links)
    assert.ok(Math.abs(dist(pose.points[l.to],pose.points[l.from])-l.length)<1e-8);
  assert.ok(dist(p.poses.at(-1).points['right-ankle'],target)<=0.03);
});
test('unreachable target fails explicitly',()=>assert.throws(()=>compile(far()),/inalcanzable/));
test('knee never hyperextends',()=>{for(const pose of resolve(recipe()).poses)assert.ok(interiorAngle(pose,'right-hip','right-knee','right-ankle')>=30);});
```

## Reparador determinista

- Entrada mínima con el defecto → salida sin el defecto.
- **Idempotencia**: `repair(repair(x))` deep-equals `repair(x)`.
- **Localidad**: las escenas sin defecto quedan deep-equal a la entrada.
- `start/end` de las escenas y el audio no cambian.

## Cámara / encuadre

- Bounds proyectados del sujeto dentro de `[margen, 1−margen]` en todas las muestras a 15 Hz.
- La ocupación cumple el `shot` pedido (wide .68 / medium .82 / detail .92) con una tolerancia de ±0,05.

## Determinismo de render

1. `node tools/ai/visual-check.mjs <props> <tmp>/a` y lo mismo en `<tmp>/b`.
2. Hash de cada `frames/*.png` en a y b: deben coincidir (si ANGLE introduce ruido mínimo, compara con `pixel-metrics.mjs` y una diferencia media < 0,5).
3. Complementa con un grep estático: `grep -rnE "useFrame|Math\.random|Date\.now|performance\.now" src` sin usos nuevos.

## Router y política

- `visual-defect-router.classify` con frases reales de `out/*/visual-quality.json` (anonimizadas) → la clase esperada.
- `production-policy.gate`: los casos frontera (84,99 / 85 / NaN / issues no vacíos) **no se cambian**; si una mejora los tocara, es un NO-GO.
