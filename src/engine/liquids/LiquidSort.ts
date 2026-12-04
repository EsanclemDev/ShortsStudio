import * as THREE from "three";

/**
 * three ordena los translúcidos por renderOrder y después por la profundidad del centro de
 * `object.boundingSphere` (si existe) llevado a mundo con matrixWorld. Si todas las piezas de un
 * líquido están en position [0,0,0] de su grupo y usan este centro (0,0,0), la profundidad sale
 * del mismo cálculo exacto (0·x = 0) y empatan: three resuelve el empate por id, es decir, por
 * orden de montaje (JSX). Así el líquido entero se ordena por distancia frente al muñeco 2D
 * (translúcido, renderOrder 0, sin depthWrite) y conserva su orden interno.
 * Radio infinito: sin recorte por frustum (pocas mallas; la geometría puede llevar el desplazamiento).
 */
const SORT_ANCHOR = new THREE.Sphere(new THREE.Vector3(), Infinity);

export const anchorLiquidSort = (mesh: THREE.Object3D | null) => {
  if (mesh) (mesh as THREE.Object3D & {boundingSphere?: THREE.Sphere}).boundingSphere = SORT_ANCHOR;
};
