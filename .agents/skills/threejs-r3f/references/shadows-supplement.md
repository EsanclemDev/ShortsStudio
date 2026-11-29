# Suplemento: sombras en three 0.178 (añadido 2026-11-28)

> Suplemento identificado. Conocimiento adaptado de `Three.js-Claude-Skill-Package` (MIT, OpenAEC Foundation); ver `docs/agent-pack-inventory.md`.

- Activación en tres pasos: `gl.shadowMap.enabled` (en `ThreeCanvas` vía `shadows`), `light.castShadow`, y `castShadow`/`receiveShadow` por malla.
- Tipos: `PCFShadowMap` (por defecto), `PCFSoftShadowMap` (más suave, más caro), `VSMShadowMap` (suave, propenso a fugas de luz). `BasicShadowMap` sólo para pruebas.
- `DirectionalLight`: ajustar `shadow.camera` (left/right/top/bottom/near/far) al volumen del sujeto; un frustum enorme pixela la sombra. `mapSize` 1024 suele bastar en vertical 1080×1920.
- Artefactos: rayado (shadow acne) ⇒ `shadow.bias` negativo pequeño (≈ -0.0005) o `normalBias` 0.02–0.05; sombra despegada (peter-panning) ⇒ bias demasiado grande; sombra cortada ⇒ frustum pequeño; sombra borrosa ⇒ `mapSize` o frustum.
- Alternativa barata sin assets: disco oscuro con degradado radial (sombra de contacto falsa) bajo el personaje; da anclaje al suelo sin coste de shadow map.
- Si la luz sigue al sujeto, mover también `light.target` y llamar a `target.updateMatrixWorld()`.
