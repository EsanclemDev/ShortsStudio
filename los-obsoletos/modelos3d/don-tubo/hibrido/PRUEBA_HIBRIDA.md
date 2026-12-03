# Prueba híbrida: animación 3D + retoque de GPU (Don Tubo, saludo)

Estado: preparada en local, sin alquilar nada. Falta el visto bueno de Enrique al esqueleto y a los gestos, y después a este coste.

## Idea
El movimiento sale del esqueleto 3D en Blender, gratis y exacto. La GPU solo «repinta» el render con el aspecto de Kling, sin inventar el movimiento.

## Método propuesto
1. **Primer fotograma con aspecto Kling**: Qwen-Image-Edit-2509, que ya está en la plantilla, aplicado a `fotograma1_3d.png` con la hoja `don-tubo_turnaround_v2` y `don-tubo_caras_v3` como referencia. Se revisa antes de seguir.
2. **Vídeo guiado**: Wan2.2 Fun Control 14B, que ComfyUI soporta de forma nativa con la LoRA LightX2V de 4 pasos. Entrada: el fotograma del paso 1 y el vídeo de control, que puede ser de profundidad o de bordes (los dos están aquí). Wan conserva el gesto y el cambio de cara del 3D y pone el acabado.
3. Reescalado y RIFE con la misma cola de siempre.

Alternativa más barata y menos fiel: Wan i2v con poco denoise sobre el render. Se descarta como primera opción porque deforma las manos y la pantalla.

## Archivos listos
- `fotograma1_3d.png` (704×1280)
- `control_profundidad_704x1280.mp4` (84 fotogramas, 24 fps)
- `control_bordes_704x1280.mp4` (84 fotogramas, 24 fps)
- Fuente: `../dontubo_saludo_v2.blend`. Cualquier gesto nuevo se vuelve a exportar con `scripts/depth.py`.

## Qué falta en la plantilla de Vast
- `onstart.sh`: bajar Wan2.2-Fun-A14B-Control, alto y bajo ruido en fp8, unos 30 GB más.
- `cola.py`: un tipo de plano `fun_control` (fotograma inicial + vídeo de control). Es una tarea mecánica: se puede encargar a Codex.

## Coste estimado (sin medir; 4090 a ~0,50 $/h)
Arranque ~10 min + fotograma Qwen ~2 min + Fun Control 2 semillas ~12 min + reescalado ~3 min ≈ 0,45 h ≈ **0,20–0,25 $**. Tope propuesto: **0,50 $**. Si se junta con la sesión del cap. 5, el arranque ya está pagado.

Fuentes: [ComfyUI · Wan2.2 Fun Control](https://docs.comfy.org/tutorials/video/wan/wan2-2-fun-control) · [Wan2.2 Fun + LightX2V 4 pasos](https://blog.comfy.org/p/comfyui-wan22-fun-inp-support)
