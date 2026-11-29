# LOS OBSOLETOS — Misión inicial de Claude Code

## Objetivo
Construir una prueba de concepto reproducible de animación cinematográfica de 15–20 segundos en un máximo objetivo de 72 horas de trabajo. El plazo es una meta, no una garantía. Priorizar calidad expresiva, consistencia y reutilización frente a cantidad de funcionalidades.

## Contexto creativo
Serie: Los Obsoletos. Temporada 1: Generación 0. Eslogan: Todos fueron imprescindibles alguna vez. Neópolis es una ciudad de dispositivos antropomórficos, dividida entre Premium, Compatibles, Obsoletos y Desconectados. La actualización obligatoria es un mecanismo de exclusión. Género: telenovela, comedia generacional, romance, misterio y ciencia ficción. El humor nace de convertir características tecnológicas de distintas épocas en rasgos humanos. Ninguna generación es intrínsecamente superior.

Personajes: Niko, móvil azul clásico resistente; Nova, smartphone premium blanco, hija de Magnus; Magnus, alcalde que lleva décadas renovándose y borró la memoria de Sinclair; Firewall, su sheriff corrupto; Glitch, consola portátil hacker; Cass, amigo de Niko; Zero, misterioso portador de información; Max Pro, rival arrogante. No inventar diseños definitivos donde falten referencias. Evitar marcas, logotipos y diseños copiados de fabricantes.

Capítulos iniciales: 1 La última actualización; 2 Restauración de fábrica; 3 ¿Dónde está mi móvil? (Magnus y Firewall secuestran a Niko, le extraen la batería; chiste de quedarse sin saldo); 4 Restauración de fábrica (título repetido pendiente de confirmación); 5 V2. No cerrar argumentos pendientes sin aprobación. Ideas T2: Discman, MP3, mensajería inspirada en Messenger, equipo de música doméstico, VHS, teléfono de rueda, SMS de politonos ficticios. No implementarlas ahora.

## Fase 0: auditoría obligatoria
Lee este documento completo. Inspecciona el repositorio ShortsStudio, git status, arquitectura, dependencias, scripts, assets, capacidades de render, audio, lipsync, validación y GPU disponible. Identifica Blender, FFmpeg, Node, Python y versiones reales. No presupongas que están instalados. No sobrescribas cambios del usuario. No leas ni imprimas secretos. No instales paquetes globales, descargues modelos ni consumas APIs de pago sin aprobación. Reutiliza lo existente. Propón una rama aislada y conserva la compatibilidad con los canales actuales. Si no hay repositorio o referencias, informa y pide sus rutas. No finjas resultados.

## Referencias
Solicita o localiza con autorización las imágenes oficiales de Don Tubo y Sinclair, la portada, audios ElevenLabs y el clip Kling 95977.mp4. No supongas que el archivo de ChatGPT está en el ordenador local. Extrae fotogramas con FFmpeg, documenta siluetas, proporciones, materiales, expresiones, gestos, iluminación y cámara. Usa el vídeo como referencia, no como fuente automática de geometría 3D. No presentes una reconstrucción aproximada como idéntica. Si falta un ángulo, documenta la decisión artística. Mantén un manifiesto de procedencia y licencias.

## Personajes piloto
Don Tubo: CRT de madera, antenas doradas, bigote negro fino, cejas expresivas, camisa hawaiana roja floral, pantalón oscuro. Voz cubana madura, teatral, afectuosa, explosiva. Muletilla ¡Ay, papá! Parraque: antenas tiemblan, interferencia analógica, pantalla reproduce brevemente una escena original de western en blanco y negro, recupera señal. No usar fragmentos de películas reales.
Sinclair: ordenador beige de 1984, teclado integrado, monóculo dorado, pajarita roja, pantalón tweed, zapatos, taza de té. Voz madura en español con acento británico, humor seco, no sonríe ante sus propios chistes. Amigo de Don Tubo desde hace décadas.
Escenario: biblioteca británica, madera, sillón de cuero, iluminación cálida. Crear assets reutilizables con materiales, rig facial y corporal, poses, miradas, manos, taza y pantalla animable. Preservar siluetas y proporciones de las referencias. Evitar apariencia de primitivas geométricas sin acabado.

## Escena piloto: El euroconector
Don Tubo, riendo: «¡Sinclair, me duele la mandíbula de tanto reírme!»
Sinclair, impasible: «No tienes mandíbula. Eres un televisor.»
Don Tubo, indignado: «¡ES UNA FORMA DE HABLAR, INGLESITO!»
Sinclair, tranquilo: «Ah. Pensaba que se te había aflojado el euroconector.»
Parraque de Don Tubo; Sinclair sigue tomando té. Sin narrador. Ajustar tiempos a la duración medida de audios reales; no acelerar artificialmente para cumplir 15 segundos. Si no hay audios específicos, generar animatic con tiempos provisionales claramente etiquetado y solicitar las cuatro intervenciones. No gastar créditos sin permiso.

## Arquitectura y ejecución
Evaluar Blender con Python para modelado, rig y render frente al motor Three.js/Remotion existente. Elegir tras una prueba corta de calidad y rendimiento, justificar elección. Preferir Blender si aporta acabado visual suficiente y es viable en el hardware; integrar con ShortsStudio mediante un adaptador aislado, no reescribir el motor. Usar FFmpeg para composición final y audio. Diseñar un esquema versionado de escena con personajes, assets, diálogo, audio, duración, emociones, acciones, cámara, iluminación y efectos. Validar referencias, rangos y solapamientos. Separar definición de personaje de actuación. Guardar IDs de voz como configuración, no credenciales. Implementar sincronización labial por audio/fonemas o aproximación documentada, miradas, parpadeos, respiración, gestos y reacciones del interlocutor. Solo habla quien tiene el turno. No exigir movimientos complejos para el piloto.

## Plan de 72 horas
Día 1: auditoría, referencias, decisión técnica, escenario y primer personaje; render de prueba estático. Revisar calidad antes de continuar.
Día 2: segundo personaje, rigs, expresiones, gestos, cámaras y parraque; prueba de 3–5 segundos. Si no se alcanza calidad suficiente, detener y explicar qué falta, proponer modelado manual o flujo híbrido Kling.
Día 3: diálogo completo, sincronización, montaje, subtítulos opcionales, render vertical 1080x1920, revisión y correcciones. Si render final no es viable, entregar animatic y evidencia de progreso sin llamarlo terminado.

## Control de calidad
Comprobar continuidad de personajes, bigote fino, antenas, monóculo, taza, ausencia de deformaciones, oclusiones y saltos; contraste de actuaciones, lipsync, ritmo cómico, legibilidad vertical, audio sin clipping, ausencia de fotogramas negros accidentales. Extraer contact sheet y métricas FFprobe. No atribuir una puntuación visual a una IA no ejecutada. Revisar visualmente si hay capacidad; si no, solicitar revisión humana. Ejecutar tests existentes y nuevos. No declarar éxito sin render verificable.

## Entregables
Proponer rutas adaptadas al repositorio: SERIES_BIBLE.md, SEASON_01.md, PRODUCTION_GUIDE.md, CONTINUITY.json, manifiesto de assets, escena piloto JSON, scripts de render, pruebas, README con comandos reproducibles, contact sheet, vídeo MP4 y reporte de limitaciones. Mantener borradores y canon separados. Documentar tiempo de render, coste real y decisiones no autorizadas. No publicar ni registrar marcas automáticamente.

## Primera respuesta y modo de trabajo
Comienza por la auditoría local y presenta resultados concretos, bloqueos y plan. Ejecuta cambios locales reversibles cuando sea viable. Agrupa cambios relacionados, evita pedir confirmación para cada edición menor. Solicita aprobación para gastos, instalaciones externas, cambios destructivos o decisiones artísticas irreversibles. No construyas los diez personajes ni un sistema de publicación nuevo en esta misión. La meta es demostrar que Don Tubo y Sinclair pueden actuar juntos con calidad y consistencia, y que el proceso se puede repetir.
