# Blender MCP en el PC de Enrique

[ahujasid/blender-mcp](https://github.com/ahujasid/blender-mcp) deja que Claude cree y modifique escenas de Blender por MCP. Sirve para **decorados de Los Obsoletos** que luego se renderizan en local. No forma parte del motor de ShortsStudio.

## Licencia y datos

- Desde la versión 2.4.0 es **GPL-3.0** (hasta la 2.3.4 era MIT). Usarlo como herramienta no afecta a nuestro código. Copiar su código dentro de ShortsStudio sí lo haría.
- **Telemetría**: guardar prompts, código, capturas y acciones es opcional (*opt-in*). Aun así, por defecto envía un registro anónimo mínimo de uso (ID de instalación, herramienta, versión, SO). Para apagarlo del todo, lanzar el servidor con `DISABLE_TELEMETRY=true` y no marcar la casilla de consentimiento del add-on.
- **De pago**: los generadores de modelos con IA (Meshy, Hyper3D Rodin, Tripo, Hunyuan3D), World Labs y su plan premium consumen créditos o claves. **No usarlos sin autorización de Enrique.**

## Instalación (resumen; seguir el README del repo para la versión actual)

1. Blender reciente, con `uv` instalado.
2. Instalar el add-on: Edit → Preferences → Add-ons → Install… → `addon.py` del repo, y activar **MCP for Blender**. Después, en el panel N, pulsar **Connect to Claude**.
3. Registrar el servidor en Claude Code con la telemetría apagada: en la config MCP, `"command": "uvx", "args": ["mcp-for-blender"], "env": {"DISABLE_TELEMETRY": "true"}` (el nombre antiguo `blender-mcp` sigue funcionando).

## Poly Haven

- HDRI, texturas y modelos **CC0**. Las herramientas son `search_assets(source="polyhaven", …)` e `import_asset(...)`, que guardan el autor y la licencia en el objeto.
- Valen para escenas **locales** de Blender de la serie.
- **Prohibidos en ShortsStudio**: nada de Poly Haven en `assets/`, `public/` ni en componentes del motor (regla 1, nada de assets externos).

## Método para decorados por script (de los reels guardados)

Generar el decorado en pasos con una comprobación visual (captura del viewport) entre cada uno: **modelo → color → materiales → luz → partículas o clima → cámara**. Cada paso en su propio script de Python idempotente, guardado en `E:\Los Obsoletos`, para poder repetirlo.

## Encaje con Kling

Kling da el material base (personajes, poses, primeros fotogramas). El decorado se construye en Blender con su encuadre y su paleta (ver `los-obsoletos/3d/ajuste_3d_vs_kling_*.png`) y se renderiza en local. Las escenas nuevas se componen sin pedir más vídeo a Kling.
