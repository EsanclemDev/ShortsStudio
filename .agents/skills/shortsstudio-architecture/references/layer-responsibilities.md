# Qué capa debe resolver cada problema

Corrige en la capa **más baja y determinista** posible. Un defecto que se arregla en el prompt reaparece; uno que se arregla en el motor desaparece en todos los temas.

| Síntoma | Capa correcta | Dónde |
|---|---|---|
| Prop inválida o rango absurdo generado por la IA | Contrato + normalizador | `EntitySchema.ts`, `VideoNormalizer.ts`, `video-generator.cjs → normalize*` |
| Sujeto recortado o demasiado pequeño | Composición determinista | `SceneComposer.fitCamera`, `DeterministicRepair.ts`, `camera-director.cjs`, `spatial-repair.cjs` |
| Inicio de escena oscuro por transición | Reparación local | `local-visual-repair.cjs`, `TransitionEngine.tsx` |
| Acción corporal inexistente | Capacidad del motor | `CartoonCharacter3D.tsx` + enum, o servicio constructivo |
| Estructura anatómica u objeto inexistente | Recurso procedural | `construction-service.cjs` / componente generado |
| La imagen no corresponde con la frase | Dirección (IA) con mejores datos | `VisualBeatCompiler.ts`, `RepairPlaybook.ts`, contexto de captions |
| Escena estática | Dirección + capacidades de movimiento | beats con ≥ 1 evento cada 2–4 s; acciones o animaciones disponibles |
| JSON truncado o inválido | Transporte / presupuesto | `ai-transport.cjs`, `context-budget.mjs`, división por escenas |
| Nota baja pero sin defecto identificable | Diagnóstico, no código | `visual-quality` (métricas objetivas) antes de tocar nada |

Prohibido en cualquier capa: umbrales, pesos, filtros de issues, condicionales por tema o ID, y assets externos (ver `CLAUDE.md`).
