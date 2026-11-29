# ShortsStudio 0.9.9 Alpha — parche sobre 0.9.2.7 / 0.9.3

No es una instalación completa. Mantener la instalación y las dependencias existentes. Cierra Electron, crea una copia de los archivos afectados (o un commit local sin secretos), extrae este ZIP dentro de `shorts-engine` y sobrescribe los archivos del parche. Ejecuta `npm run desktop`. No incluye tokens, `.secrets`, `.env`, bases de datos, vídeos, ni `node_modules`.

## Uso
En Producción, abre Producción autónoma, carga proyectos y voces, introduce un tema o selecciona un proyecto existente, elige duración/voz/modelo, y pulsa Generar hasta revisión. Opcionalmente activa revisión visual IA y optimización. Usa un término científico en inglés en la búsqueda para mejorar resultados de Europe PMC. Requiere configuración previa de Gemini/proveedor, ElevenLabs, Python/lipsync, FFmpeg y Remotion. Utiliza los créditos de los proveedores que ya tengas configurados.

El flujo se detiene en revisión humana; nunca publica automáticamente. Si falla un paso, elige el proyecto existente para reutilizar el guion, audio y composición ya guardados; el render puede repetirse. Los diarios de ejecución se guardan localmente, pero no hay recuperación automática tras reiniciar ni reintentos indiscriminados. Los proyectos con archivos de publicación conocidos no se sobrescriben. No se cambian credenciales.

## Cambios
- 0.9.3: arreglo de inicio, interpolación de posición/tamaño del personaje entre escenas contiguas, sin alterar transiciones explícitas.
- 0.9.4: FFmpeg analiza negro, ausencia de pista de audio y silencio prolongado; memoria persistente y reglas en el contexto del Director. Una auditoría no disponible bloquea el flujo autónomo. Silencio y negro intermedio son avisos, no diagnóstico de sincronización.
- 0.9.5: reutiliza director, evaluación editorial, optimizador con comparación y revisión visual opcional (mosaico de Remotion existente; no análisis de cada frame por IA).
- 0.9.6: consulta pública a Europe PMC, guarda fuentes recuperadas y pasa extractos al guion nuevo. No verifica independientemente hechos ni relevancia; revisión humana obligatoria. Si no hay fuentes, avisa.
- 0.9.7: orquestador de diez etapas con progreso, persistencia y exclusión de operaciones manuales concurrentes por IPC. Reutiliza artefactos existentes.
- 0.9.8: reutiliza análisis social existente y sus umbrales; combina aprendizaje social con memoria técnica. No reentrena Gemini.
- 0.9.9: integración inicial y pantalla de Producción autónoma. No se considera estable ni feature-complete definitivo: quedan pruebas con proveedores reales, ajustes de animación avanzada y recuperación automática tras reinicio.

## Pruebas realizadas
Node 22: 20 pruebas unitarias/integración simulada (incluye aprendizaje, director/flujo simulado, análisis social, continuidad y comparación editorial). FFmpeg real: vídeo sintético con 400 ms negros y vídeo sin pista de audio. Sintaxis de los JS/CJS del parche. No se ha ejecutado Electron, compilación TypeScript completa, Remotion ni servicios con credenciales reales en este entorno.

Para repetir: `node --test desktop/production-099.test.cjs desktop/learning.test.cjs desktop/continuity.test.cjs desktop/quality-comparison.test.cjs desktop/spatial.test.cjs desktop/live-analytics.test.cjs`.
