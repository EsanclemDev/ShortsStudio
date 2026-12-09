// Genera un escenario 2D ilustrado con la herramienta de imágenes de Codex, siempre con el mismo estilo y encuadre.
// Uso: node tools/claude-studio/escenario.mjs <nombre> "<qué se ve>"   → public/images/escenarios/<nombre>.jpg
// Gasta la cuota de Codex del usuario: sólo con su autorización. No pisa un escenario que ya exista.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const [name, scene] = process.argv.slice(2);
if (!/^[\w-]+$/.test(name ?? '') || !scene) { console.error('Uso: node tools/claude-studio/escenario.mjs <nombre> "<qué se ve>"'); process.exit(1); }
const dir = path.resolve(import.meta.dirname, '../../public/images/escenarios'), out = path.join(dir, name + '.jpg'), png = path.join(dir, name + '.png');
if (fs.existsSync(out)) { console.error('Ya existe: ' + out); process.exit(1); }
fs.mkdirSync(dir, { recursive: true });

const prompt = (name, scene) => `Genera UNA imagen con tu herramienta de generación de imágenes y guárdala como PNG en este directorio con el nombre ${name}.png (vertical 9:16, por ejemplo 1024x1536). ` +
  'Contenido: fondo de escena para una animación 2D de dibujos animados estilo cartoon plano (colores planos con sombreado cel suave, contornos finos oscuros, paleta cálida y saturada, como una serie animada para YouTube Shorts). ' +
  `Escena: ${scene}. Vista a la altura de los ojos. SIN personajes, SIN personas, SIN texto ni letras. ` +
  'Deja el tercio central inferior despejado (suelo libre) porque ahí se colocará un personaje. No hagas nada más que generar y guardar la imagen; al final responde solo con la ruta del archivo.';

// el prompt va por stdin: con shell (necesario para codex.cmd en Windows) las comillas del texto romperían los argumentos
// codex puede acabar con error (p. ej. límite de uso) después de guardar la imagen: vale si el PNG está
try { execFileSync('codex', ['exec', '--skip-git-repo-check', '-s', 'workspace-write', '-'], { cwd: dir, input: prompt(name, scene), stdio: ['pipe', 'inherit', 'inherit'], shell: process.platform === 'win32' }); } catch (e) { if (!fs.existsSync(png)) throw e; }
if (!fs.existsSync(png)) { console.error('Codex no guardó ' + png); process.exit(1); }
execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-i', png, '-q:v', '3', out]);
fs.rmSync(png);
console.log(out);
