# Animática del cap. 2: voces reales + tarjetas + pantallas de parraque + sonido, con un cartón rotulado en cada plano de GPU.
# Sirve para fijar ritmo y duración antes de encender la GPU. No gasta nada.
# Uso: python animatica.py --guion <t1c02-restauracion-de-fabrica.json> --audio <dir con L1.mp3…, L4_pad.mp3, L16_pad.mp3> --piezas <dir out de piezas.py> --out <dir>
import argparse, json, pathlib, subprocess, textwrap
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ap = argparse.ArgumentParser()
ap.add_argument("--guion", required=True); ap.add_argument("--audio", required=True)
ap.add_argument("--piezas", required=True); ap.add_argument("--out", required=True)
A = ap.parse_args()
G = json.load(open(A.guion, encoding="utf-8")); AUD = pathlib.Path(A.audio); PZ = pathlib.Path(A.piezas)
OUT = pathlib.Path(A.out); OUT.mkdir(parents=True, exist_ok=True); TMP = OUT/"_seg"; TMP.mkdir(exist_ok=True)
FPS, W, H, SR = 24, 1920, 1080, 48000
ENC = ["-c:v", "libx264", "-crf", "20", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", str(FPS)]
def pick(*c):
    for p in c:
        if pathlib.Path(p).exists(): return p
    raise SystemExit("Falta fuente")
BOLD = pick("C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf", "/usr/share/fonts/truetype/lato/Lato-Bold.ttf", "/usr/share/fonts/opentype/inter/Inter-Bold.otf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")
REG = pick("C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf", "/usr/share/fonts/truetype/lato/Lato-Medium.ttf", "/usr/share/fonts/opentype/inter/Inter-Medium.otf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")
def run(c): subprocess.run(c, check=True, stdin=subprocess.DEVNULL)

CARDS = {9: "p09_lcd_busca_a_zero.mp4", 24: "p24_lcd_nova.mp4", 29: "p29_lcd_no_te_restauren.mp4", 31: "p31_error410.mp4", 32: "p32_titulo.mp4"}
SCREENS = {5: "p05_pantalla_western.mp4", 26: "p26_pantalla_romance.mp4"}   # el 26 reutiliza el clip del 5: misma cara, otra pantalla
SFX = {1: [("pasos_plastico.wav", .4, .5)], 5: [("interferencia.wav", 0, .5), ("armonica_western.wav", .3, .6)],
       7: [("puerta_madera.wav", 0, .6), ("pasos_plastico.wav", .9, .6)], 9: [("vibracion.wav", 0, .6)],
       12: [("glitch_salto_8bit.wav", 1.5, .6)], 24: [("vibracion.wav", 0, .6), ("politono_nova.wav", .2, .35)],
       26: [("interferencia.wav", 0, .4), ("piano_romantico.wav", .25, .55)], 29: [("interferencia.wav", 0, .5)], 31: [("interferencia.wav", 0, .6)]}
TYPING = {9: (0.3, 22, "No estás obsoleto.\nQuieren que desaparezcas.\nBusca a Zero."), 29: (0.8, 16, "No dejes\nque te restauren.")}
ESC_COL = {1: (52, 38, 30), 2: (40, 40, 52), 3: (30, 48, 44), 4: (48, 34, 40), 5: (34, 44, 56), 6: (24, 24, 28)}

def card(s):
    # cartón de plano pendiente de GPU, con lo que pasa y la línea
    im = Image.new("RGB", (W, H), ESC_COL[s["esc"]]); d = ImageDraw.Draw(im)
    d.rectangle((60, 60, W - 60, H - 60), outline=(131, 230, 203), width=3)
    d.text((110, 100), f"PL. {s['id']} · {s['escala']} · {s['gen'].upper()} · prio {s['prio']}", font=ImageFont.truetype(BOLD, 52), fill=(131, 230, 203))
    d.text((110, 175), " / ".join(s["chars"]).upper(), font=ImageFont.truetype(BOLD, 44), fill=(215, 183, 123))
    y = 270
    for ln in textwrap.wrap(s.get("accion", ""), 70)[:5]: d.text((110, y), ln, font=ImageFont.truetype(REG, 38), fill=(220, 220, 220)); y += 50
    if s.get("line"):
        y += 30
        for ln in textwrap.wrap("«" + s["line"] + "»", 42)[:3]: d.text((110, y), ln, font=ImageFont.truetype(BOLD, 64), fill=(255, 255, 255)); y += 80
    if s.get("eje"): d.text((110, H - 140), "Mirada: " + s["eje"][:110], font=ImageFont.truetype(REG, 30), fill=(170, 170, 170))
    return im
def tv(s):
    # parraque: marco de televisor con la pantalla compuesta encima
    im = Image.new("RGB", (W, H), (60, 36, 22)); d = ImageDraw.Draw(im)
    d.rounded_rectangle((420, 120, 1500, 1000), 60, fill=(120, 80, 45)); d.rounded_rectangle((470, 170, 1450, 950), 80, fill=(20, 20, 20))
    d.line((800, 120, 640, 10), fill=(215, 183, 123), width=8); d.line((1120, 120, 1280, 10), fill=(215, 183, 123), width=8)
    d.text((70, 60), f"PL. {s['id']} · PARRAQUE ({'reutiliza el clip del pl. 5' if s['id'] == 26 else 'clip GPU'})", font=ImageFont.truetype(BOLD, 44), fill=(131, 230, 203))
    return im

segs, t = [], 0.0; events = []; subs = []
for s in G["shots"]:
    d = float(s["dur"]); n = s["id"]; f = TMP/f"{n:02d}.mp4"
    if n in CARDS and (PZ/CARDS[n]).exists():
        run(["ffmpeg", "-y", "-v", "error", "-i", str(PZ/CARDS[n]), "-vf", f"tpad=stop_mode=clone:stop_duration={d},trim=0:{d},setpts=PTS-STARTPTS", "-an"] + ENC + [str(f)])
    elif n in SCREENS:
        bg = TMP/f"{n:02d}.png"; tv(s).save(bg)
        run(["ffmpeg", "-y", "-v", "error", "-loop", "1", "-t", str(d), "-i", str(bg), "-i", str(PZ/SCREENS[n]), "-filter_complex",
             f"[1:v]scale=900:675,tpad=start_duration=0.5:start_mode=clone:stop_mode=clone:stop_duration={d}[p];[0:v][p]overlay=510:222:shortest=0,trim=0:{d}", "-an"] + ENC + [str(f)])
    else:
        png = TMP/f"{n:02d}.png"; card(s).save(png)
        run(["ffmpeg", "-y", "-v", "error", "-loop", "1", "-t", str(d), "-i", str(png), "-an"] + ENC + [str(f)])
    segs.append(f)
    if s.get("line"):
        lid = s["lineId"]; a = AUD/f"{lid}_pad.mp3"; a = a if a.exists() else AUD/f"{lid}.mp3"
        events.append((a, t + 0.15, 1.0)); subs.append((t + 0.15 + (s.get("audio_pre") or 0), t + 0.15 + s.get("audioS", d - 0.3), s["line"]))
    if s.get("voz_off"):
        lid = s["voz_off"]["lineId"]; st = t + d - 1.15
        events.append((AUD/f"{lid}.mp3", st, 1.0)); subs.append((st, st + 1.0, "GLITCH: " + s["voz_off"]["line"]))
    for name, off, vol in SFX.get(n, []): events.append((PZ/name, t + off, vol))
    if n in TYPING:
        t0, rate, msg = TYPING[n]
        for k in range(len(msg.replace("\n", ""))): events.append((PZ/"tecla_lcd.wav", t + t0 + k / rate, .12))
    t += d
total = t

def load(p):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", str(p), "-f", "f32le", "-ac", "1", "-ar", str(SR), "-"], capture_output=True, check=True, stdin=subprocess.DEVNULL)
    return np.frombuffer(r.stdout, np.float32)
mix = np.zeros(int((total + 1) * SR), np.float32); cache = {}
amb_end = sum(float(s["dur"]) for s in G["shots"] if s["id"] < 31)
amb = load(PZ/"amb_biblioteca_30s.wav"); amb = np.tile(amb, int(amb_end * SR) // len(amb) + 1)[:int(amb_end * SR)] * 0.12
fade = np.minimum(1, np.arange(len(amb)) / (0.5 * SR)) * np.minimum(1, (len(amb) - np.arange(len(amb))) / (0.3 * SR)); mix[:len(amb)] += amb * fade
for p, st, vol in events:
    if not pathlib.Path(p).exists(): print("falta", p); continue
    x = cache.setdefault(str(p), load(p)); i = int(st * SR); x = x[:len(mix) - i]; mix[i:i + len(x)] += x * vol
wav = OUT/"_mix.wav"; s16 = (np.clip(mix, -1, 1) * 32767).astype("<i2")
import wave
with wave.open(str(wav), "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(s16.tobytes())

lst = OUT/"_lista.txt"; lst.write_text("".join(f"file '{p.resolve().as_posix()}'\n" for p in segs), encoding="utf-8")
vid = OUT/"_video.mp4"; run(["ffmpeg", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(lst), "-c", "copy", str(vid)])
final = OUT/"t1c02_animatica_v1.mp4"
run(["ffmpeg", "-y", "-v", "error", "-i", str(vid), "-i", str(wav), "-af", "loudnorm=I=-15:TP=-1.5", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-t", f"{total:.3f}", "-movflags", "+faststart", str(final)])
def ts(x): ms = int(round(x * 1000)); return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"
(OUT/"t1c02_animatica_v1.srt").write_text("".join(f"{i}\n{ts(a)} --> {ts(b)}\n{txt}\n\n" for i, (a, b, txt) in enumerate(subs, 1)), encoding="utf-8")
print(f"ok {final} · {total:.1f} s · {len(segs)} planos")
