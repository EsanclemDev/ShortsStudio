# Salida estructurada, tokens y reparación

## Hoy: `json_object`

Garantiza JSON sintáctico (casi siempre), pero no el esquema. La validación real la hace Zod después. Los fallos típicos y su tratamiento:

| Fallo | Detección | Tratamiento actual | Mejora posible |
|---|---|---|---|
| Truncado | `finish_reason:'length'` | error “truncada” | dividir por escenas; subir `max_tokens` sólo en el reintento |
| JSON roto al final | parse falla y el texto no cierra en `}` | error | nada: no reparar textos sin cierre |
| JSON con defectos menores | parse falla y cierra en `}` | `jsonrepair` | registrar la frecuencia por modelo (`ai-json-history/`) |
| Devuelve un esquema en lugar de una instancia | claves `type/properties/$schema` | rechazo (Zod) | detección explícita con mensaje de feedback claro |
| Prop desconocida | `strictObject` | candidato rechazado | feedback con la ruta y la lista de props válidas de ese tipo |

## A incorporar: `json_schema` en el endpoint compatible

La API compatible con OpenAI de Gemini acepta `response_format` con un esquema (verificado en la documentación con Context7: `client.beta.chat.completions.parse(..., response_format=Modelo)`). Propuesta:
1. Generar el esquema desde Zod con `z.toJSONSchema(schema, {io:'input'})` y simplificarlo (`stripSchemaMetadata`).
2. Enviarlo como `response_format:{type:'json_schema', json_schema:{name, schema, strict:true}}` en los roles con salida acotada (editorial, visual, script).
3. Mantener la validación Zod igualmente: el esquema del proveedor no admite todas las restricciones (refinements, regex complejas).
4. Medir antes y después la tasa de rechazo por validación en `ai-json-history` y en `autonomy-learning` (`classification:'validation'`).

Las uniones grandes y los esquemas muy anidados pueden superar los límites del proveedor: para `video.json` completo, mejor generar por escena.

## Razonamiento

`reasoning_effort` (low/medium/high) en el endpoint compatible; es incompatible con usar a la vez `thinking_config` en `extra_body`. Para la evaluación y la composición puede mejorar la calidad a costa de tokens y latencia. Pruébalo con el mismo conjunto de benchmark (`regression-testing`) antes de adoptarlo, y nunca durante una comparación antes/después.

## Presupuesto de contexto

- `tools/ai/context-budget.mjs` mide el tamaño del contexto. El catálogo completo pesa mucho: usa `compactCatalog` (sólo los IDs, las categorías y los props necesarios).
- Orden de recorte cuando falta espacio: ejemplos → learning antiguo → captions fuera de la escena → descripciones del catálogo. Nunca recortes los enums ni el contrato.
- `ai-budget.cjs` controla el gasto en unidades por producción; la revisión visual reserva 18–26 unidades.
