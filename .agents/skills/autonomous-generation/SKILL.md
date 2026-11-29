---
name: autonomous-generation
description: Bucle de generación autónoma de ShortsStudio (tema → Generar → review_required). Orquestador de 10 etapas, puerta de calidad 85/85/0 críticos, ciclo diagnóstico→enrutado→reparación localizada→comparación, escalera de estrategias, aceptación comparable de candidatos, recuperación ante proveedores, aprendizaje entre producciones y hoja de ruta de capacidades autónomas. Úsala para diagnosticar por qué una producción no pasa la puerta, diseñar reparaciones localizadas o planificar mejoras del pipeline.
---

# Generación autónoma

## Bucle de control (`desktop/orchestrator.cjs`)

```
Investigación → Guion → Audio → Preparación → Dirección visual(+local repair)
  → Evaluación editorial ─┐
  → Optimización editorial (≤5, o ≤2 si ya está en 80–84 con visual) mientras <85 y haya presupuesto
  → Captura + Revisión visual → defects() ─┐
  → Optimización visual (≤5) mientras !gate.pass ── re-evaluación visual + editorial tras cada aceptación
  → gate() → Render + auditoría FFmpeg → Metadatos → review_required
```

- Puerta: `production-policy.gate` ⇒ editorial ≥ 85, visual ≥ 85 y `issues.length === 0` (`STYLE_2D`, `VISUAL_CRITICAL`, spatial).
- Aceptación visual: `visualCandidate(before, after, …)` exige el mismo modelo y la misma cobertura, que no aumenten los defectos y que (bajen los defectos con una nota ≥ antes − 3) o (nota ≥ antes + 2 sin que ninguna escena no tocada empeore más de 5).
- Estrategias: `targeted → restructure → regenerate → components → rethink`, elegidas por historial (`creative.next`, `autonomy-learning.order`).

## Ciclo de mejora de una producción

1. **Diagnosticar** (`references/diagnosis-routing.md`): qué falla, en qué escena y de qué clase (`camera | anatomy | motion | composition | scene`).
2. **Elegir la capa** (`shortsstudio-architecture/references/layer-responsibilities.md`): determinista > capacidad del motor > dirección IA.
3. **Reparar localmente** (`references/localized-repair.md`): sólo las escenas afectadas, con tiempos y audio protegidos.
4. **Comparar** en condiciones comparables; registrar el intento (aceptado o rechazado, y el motivo).
5. **Aprender**: el intento queda en `.secrets/desktop/autonomy-learning/`, y las recetas aprobadas en `out/construction-learning/`.

## Qué referencia cargar

| Necesidad | Archivo |
|---|---|
| Leer los artefactos de una producción y enrutar defectos | `references/diagnosis-routing.md` |
| Técnicas de reparación localizada de escenas | `references/localized-repair.md` |
| Hoja de ruta para llegar a ≥ 85/85 de forma general | `references/engine-roadmap.md` |
| Errores conocidos y recurrentes (visuales y técnicos) | `references/known-errors.md` |

Los agentes especialistas los reparte el agente `generacion-autonoma`. Las reglas obligatorias están en `CLAUDE.md`; no se repiten aquí.
