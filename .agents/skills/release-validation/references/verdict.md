# Veredicto

```
RELEASE: <rama/versión>  base: <ref>  commit: <sha>      VEREDICTO: GO | NO-GO
Bloqueos:
  - <paso>: <evidencia literal>
Avisos:
  - …
Evidencia:
  audit-rules: <n bloqueos / n avisos>
  check-desktop: <pasados>/<total>     tsc: OK|n errores     tools/check: <pasados>/<total>
  render: <ruta mp4> blackdetect: … silencedetect: …
  pixel-metrics: escenas con avisos <n> (<lista>)
No verificado (y por qué): Electron | proveedores reales | benchmark de calidad | …
```

## Criterios

- **GO**: ningún bloqueo; los avisos están explicados; todo lo no verificado está declarado y no afecta a lo que la release afirma.
- **NO-GO**: cualquier bloqueo; o la release afirma una mejora de calidad sin el benchmark comparable; o un paso relevante falló y se omitió sin declararlo.
- Nunca un GO “condicional” por un paso no ejecutado que sea el núcleo del cambio (por ejemplo, un render no probado en un cambio de `src/`).
