# Suplemento: dirección de movimiento y coreografía (añadido 2026-11-28)

> Suplemento identificado: no reemplaza a las otras referencias. Ideas adaptadas de `awesome-motion-design-agent-skills` (CC0) y `3d-web-pack` (MIT); ver `docs/agent-pack-inventory.md`.

- **Decidir el trabajo del movimiento** antes de animar: guiar la atención, explicar un estado o enseñar un mecanismo. Si no cumple ninguno, sobra.
- **Tokens de tiempo en frames (30 fps)**: micro 6–8 f, entrada de elemento 12–18 f, gesto del presentador 18–30 f, movimiento de cámara 45–90 f. Reutilizarlos da ritmo coherente entre escenas.
- **Jerarquía**: un movimiento principal por beat; los secundarios con amplitud ≤ 30 % y desfase (stagger) de 3–6 f.
- **Interrupción y asentamiento**: todo movimiento termina en una pose de reposo legible antes del corte (settle de 6–10 f), para que el frame 100 % del contact sheet no salga a medias.
- **Cámara y sujeto no compiten**: si el personaje hace una acción grande, la cámara se queda quieta o acompaña lenta; si la cámara viaja, el sujeto mantiene la pose.
- **Determinismo**: todo sale de `interpolate`/`spring` de Remotion sobre `useCurrentFrame()`; nada de timelines GSAP/anime.js ni reloj real.
