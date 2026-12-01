# 0.8.6.6 + 0.8.6.7 — actualización parcial experimental
Base: archivo shortsstdio-current.zip recibido (UI 0.8.6.4). No incluye Retention Engine 0.8.6.5.
Extraer en la raíz del motor, conservar .secrets, out y node_modules. Hacer commit previo. Ejecutar node --test desktop/audio.test.cjs desktop/director.test.cjs desktop/production-backup.test.cjs, npx tsc --noEmit y npm run desktop.
## Journey
Campo opcional anatomicalJourney en una escena de producción o parche manual. Ejemplo de campo: {"host":"host","organs":{"stomach":"organ"},"steps":[{"time":0,"target":"body"},{"time":2,"target":"stomach"},{"time":5,"target":"stomach"},{"time":7,"target":"body"}]}. La escena debe durar al menos 7 segundos; host fijo billboard:false, sin tracks, action idle/talk; organ entidad existente con escala adecuada y sin track de posición. El importador compila a tracks normales. Los anclajes son aproximados para el personaje SVG frontal; no hay LOD automático, pantalla dividida ni secciones nuevas. Revisar en Studio. Catálogo existente incluye pasta, fatdrop, strength-glycogen y gum-stomach-cutaway.
## Production Manager
Reemplazar/eliminar desde Director. Backups en out/<id>/backups/<uuid>; se conserva audio y se invalida MP4. Se rechazan producciones con ledger de publicación. No hay restauración GUI; cerrar Studio y copiar manualmente archivos del backup si necesario. Cerrar preview antes de editar; no editar simultáneamente desde CLI. Assets registrados son inmutables y no se eliminan en rollback.
## Audio
Corregida ruta real de Whisper y lectura de JSON. Instalar requirements de tools/transcription en venv. Coincidencia textual aproximada con guion, no forced alignment. Los timestamps son de Whisper. Duración y lipsync siguen en pipeline existente.
## Pendiente
Validación TypeScript y render real en Windows; composición por regiones, zonas seguras, LOD, animaciones internas nuevas, alineación forzada y pruebas visuales. No es una release completa de las dos versiones.
