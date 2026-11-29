# Lumbar externo — progreso (agente Manim + montaje)
- [x] S2, S6 Manim → out/lumbar-externo/clips/S2.mp4, S6.mp4
- [x] Overlays alfa (qtrle ARGB) → clips/OvForce.mov (S4), clips/OvMeter.mov (S7)
- [x] Subtítulos ASS (gancho 0–2,5 s + grupos 1–3 palabras, clave en recuadro ámbar) y bed SFX+música numpy (scratchpad lumbar-ext/)
- [ ] Esperando clips/blender-done.json → montaje (scratchpad lumbar-ext/assemble.sh)
- [x] Montaje → out/lumbar-externo/video.mp4 (42,73 s, H.264 yuv420p 30 fps, AAC 48 kHz, −14,8 LUFS, sin negro ni silencios); contact-sheet.png revisada.
- Evaluador visual del pipeline: no viable sin modificar código (exige video.json/huella/resource-review y modelo de ai-pool.json).
- Pendientes: subtítulos sin contorno en palabras normales; «✓ suave» del medidor S7 se ve como un recuadro (glifo ausente) y queda tapado por la curva; S6 con poca diferencia visible entre muelles en varios frames.
