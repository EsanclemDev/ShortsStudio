# Protocolo de revisión visual

## Pasos

1. Identifica la captura vigente: `resource-review.json → folder` (o la `visual-quality-*` más reciente).
2. `pixel-metrics.mjs` sobre esa carpeta → tabla por escena.
3. Abre `contact-sheet.png` (Read como imagen) o `report.html` (Playwright, viewport 540×960).
4. Para cada escena, compara **lo pedido** (`director-input.json`: frase + `visualIntent`) con **lo visto** en los frames 1–5.
5. Clasifica cada defecto con `visual-defect-router.classify` y asígnale severidad.
6. Contrasta con `visual-quality.json`: ¿coinciden tus defectos con los del revisor IA? Las discrepancias son información (posible falso positivo o negativo).

## Checklist por escena

- [ ] Protagonista identificable en < 1 s, con ≥ 35 % de la altura útil.
- [ ] La acción o el proceso de la frase ocurre visiblemente.
- [ ] Hay movimiento entre los frames 1 → 5 (motion ≥ 2).
- [ ] Frame 1 legible (darkStart ≥ 0,55; sin negro).
- [ ] Sin recortes del sujeto durante la acción; sin oclusión de la cara.
- [ ] 16 % inferior despejado; sin texto cortado.
- [ ] Estilo, paleta, vestimenta y entorno coherentes con las escenas vecinas.
- [ ] Estilo solicitado respetado (cartoon3d ⇒ ningún personaje 2D).

## Formato de informe

```
Producción: <carpeta>   Captura: <visual-quality-uuid>   Modelo evaluador: <model>  Cobertura: <coverage>
Nota visual: <n>  Editorial: <n>  Gate: PASS/FAIL (<reasons>)

| Escena | Frame | Sev. | Clase | Problema | Evidencia (métrica / celda) | Especialista |

Causas raíz generales (capacidades del motor que faltan): 1… 2… 3…
Riesgos de regresión: …
```
