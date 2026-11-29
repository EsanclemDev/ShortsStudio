# Patrones de keyframes (entity tracks)

Tiempos en segundos relativos a la escena. Copia la estructura, no los valores.

## Entrada con anticipación y asentamiento (pop-in)

```json
{"property":"scale","keyframes":[
 {"time":0.00,"value":0.001},
 {"time":0.25,"value":1.12,"easing":"easeOut"},
 {"time":0.40,"value":0.97,"easing":"easeInOut"},
 {"time":0.55,"value":1.00,"easing":"easeInOut"}]}
```
Overshoot del 8–15 %. Para objetos “pesados”, menos overshoot y más duración.

## Desplazamiento con intención (A → B)

```json
{"property":"position","keyframes":[
 {"time":1.0,"value":[0,1,0]},
 {"time":1.15,"value":[-0.06,0.98,0],"easing":"easeOut"},
 {"time":1.9,"value":[1.2,1,0],"easing":"easeInOut"},
 {"time":2.05,"value":[1.16,1,0],"easing":"easeOut"}]}
```
Retroceso breve (anticipación) → recorrido → pequeño rebote (settle).

## Énfasis sincronizado con una palabra

Pulso de escala + emisión justo en `captionWord.startMs/1000 − 0.1`:
```json
{"property":"scale","keyframes":[{"time":2.30,"value":1},{"time":2.42,"value":1.18,"easing":"easeOut"},{"time":2.75,"value":1,"easing":"easeInOut"}]}
```

## Ciclo (respiración, latido, flotación) sin código

Repite pares de keyframes con un periodo fijo. Un loop limpio termina con el valor inicial:
```json
{"property":"position","keyframes":[{"time":0,"value":[0,1,0]},{"time":1,"value":[0,1.08,0],"easing":"easeInOut"},{"time":2,"value":[0,1,0],"easing":"easeInOut"},{"time":3,"value":[0,1.08,0],"easing":"easeInOut"},{"time":4,"value":[0,1,0],"easing":"easeInOut"}]}
```
Si existe una animación nativa (`heartbeat`, `breathing`, `float`, `pulse`), úsala en vez de tracks.

## Stagger (aparición en cascada)

N entidades iguales con `start` desplazado 0,08–0,15 s; o el mismo track con offsets. Comunica “muchos” o “proceso en cadena” (cascada de señalización, ATP liberado).

## Movimiento secundario

El protagonista se mueve y los elementos asociados le siguen con 0,1–0,2 s de retraso y menor amplitud (etiqueta que sigue al órgano, partículas que siguen a una corriente). Da peso y cohesión.

## Color como estado

```json
{"property":"color","keyframes":[{"time":0,"value":"#38bdf8"},{"time":1.5,"value":"#ff3b30","easing":"easeInOut"}]}
```
Interpolación RGB lineal: entre tonos opuestos pasa por grises. Para cambios grandes de tono, añade un keyframe intermedio saturado.

## Errores frecuentes

- Keyframes con el mismo `time` → Zod: “Keyframes must be strictly increasing”.
- `easing:'step'` en el primer keyframe: no tiene efecto (se aplica al segmento que termina en ese keyframe).
- Track sobre `props.position` cuando la entidad no declara `position` → `Missing property position`.
- Animar `scale` de un `generated` sin tener en cuenta `normalization`: la escala multiplica la normalizada.
