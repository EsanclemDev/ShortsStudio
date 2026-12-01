# Motor v2: hoja de ruta (objetivo: calidad cercana a Kling, 100 % procedural)

Punto de partida (2026-11-30): personaje 3D realista opcional (`appearance.realism`) con canon de Vitruvio, miembros continuos, clavícula, narrador en off y encuadres por tipo de escena.

Prioridad por impacto visual (reordénala si las capturas dicen otra cosa):
1. **Iluminación cinematográfica:**
   - luz clave, de relleno y contraluz por escena;
   - sombras suaves de contacto y oclusión ambiental;
   - fondo con profundidad (degradado, y suelo con sombra o reflejo).
2. **Materiales:**
   - piel con subsurface falso (shader determinista, fresnel o rim);
   - tela con sheen y pliegues procedurales;
   - pelo con mechones de geometría;
   - ojos con córnea y brillo especular.
3. **Postproceso:**
   - color grading, viñeta suave y bloom contenido;
   - desenfoque de profundidad en planos cerrados;
   - motion blur de cámara, si es determinista.
   - Sin frames oscuros.
4. **Cuerpo:**
   - torso esculpido (lathe o extrusión en vez de elipsoides);
   - manos con dedos articulados y pies con zapatilla modelada;
   - cuello y trapecio;
   - ropa con caída.
5. **Cara y actuación:**
   - expresiones sutiles de cejas, párpados y boca;
   - mirada dirigida;
   - micro-movimientos (respiración, peso, parpadeo);
   - anticipación y seguimiento en las acciones.
6. **Animación:** easing y arcos naturales, pies sin deslizar y transiciones suaves entre acciones.
7. **Cámara:** movimientos con inercia, profundidad de campo y composición (tercios, aire sobre la cabeza).
8. **2D:** personaje 2D con animación profesional (línea limpia, sombreado en 2 tonos, squash and stretch, poses claras) y los mismos planos de cámara.
9. **Órganos:** materiales húmedos o translúcidos, detalle anatómico e integración con la luz de la escena.

## PRIORIDAD DEL USUARIO (2026-12-01, antes que el resto de pendientes)
**Subir escaleras no se lee: parece correr en el sitio con las piernas rectas.**
- Hay que dibujar escalones procedurales bajo los pies (escalera que avanza o desplazamiento de cámara/escalera) para que cada paso apoye en un escalón real.
- Hay que flexionar de verdad cadera y rodilla en el personaje realista: con `REALISTIC_LEG_SCALE`, `climbStep` acaba con las piernas casi rectas.
- Cómo comprobarlo: capturas de la escena 1 de `escaleras-reto-25-7-2`.
- Ya hecho en sesión (commit aparte): órganos reducidos (`GROW`) y subidos al pecho realista (`ORGAN_DY = 0.15` en build.mjs).
