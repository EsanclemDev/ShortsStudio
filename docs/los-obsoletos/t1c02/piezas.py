# Piezas locales del cap. 2 (sin GPU): tarjetas LCD, ERROR 410, título, pantallas de los parraques y efectos de sonido.
# Uso: python3 piezas.py [todo|tarjetas|parraques|sfx]   -> salida en ./out/
# Sólo numpy + PIL + ffmpeg. Todo procedural y original: nada descargado, nada de películas reales.
import math, pathlib, subprocess, sys, wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = pathlib.Path(__file__).resolve().parent; OUT = HERE/"out"; OUT.mkdir(exist_ok=True)
FPS = 24; W, H = 1920, 1080; SR = 48000
def pick(*c):
    for p in c:
        if pathlib.Path(p).exists(): return p
    raise SystemExit("Falta fuente: " + c[0])
LATO = pick("/usr/share/fonts/truetype/lato/Lato-Bold.ttf", "C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf", "/usr/share/fonts/opentype/inter/Inter-Bold.otf", "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")
LATO_M = pick("/usr/share/fonts/truetype/lato/Lato-Medium.ttf", "C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf", "/usr/share/fonts/opentype/inter/Inter-Medium.otf", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")
MONO = pick("/usr/share/fonts/truetype/dejavu/DejaVuSansMono-Bold.ttf", "C:/Windows/Fonts/consolab.ttf", "C:/Windows/Fonts/courbd.ttf")
def font(p, s): return ImageFont.truetype(p, s)
RNG = np.random.default_rng(2)
ENC = ["-c:v", "libx264", "-crf", "16", "-preset", "medium", "-pix_fmt", "yuv420p", "-r", str(FPS)]

def write_video(name, frames, w, h, n):
    p = subprocess.Popen(["ffmpeg", "-y", "-v", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{w}x{h}", "-r", str(FPS), "-i", "-"] + ENC + ["-movflags", "+faststart", str(OUT/name)], stdin=subprocess.PIPE)
    for i in range(n): p.stdin.write(np.ascontiguousarray(frames(i / FPS), dtype=np.uint8).tobytes())
    p.stdin.close(); p.wait(); print("ok", name)

# ---------------- tarjetas ----------------
LCD_BG, LCD_INK = (123, 166, 86), (26, 44, 20)   # mismo verde del LCD de Niko que en el cap. 1
def vignette(w, h, k=0.45):
    y, x = np.mgrid[0:h, 0:w]; r = np.sqrt(((x - w / 2) / (w / 2)) ** 2 + ((y - h / 2) / (h / 2)) ** 2)
    return np.clip(1 - k * np.clip(r - 0.55, 0, 1) * 1.6, 0, 1)[..., None]
VIG = vignette(W, H)
def lcd(header, msg, extra=None, t0=0.3, rate=22):
    def f(t):
        im = Image.new("RGB", (W, H), LCD_BG); dr = ImageDraw.Draw(im)
        for y in range(0, H, 6): dr.line((0, y, W, y), fill=(115, 157, 80))
        dr.text((60, 50), header, font=font(MONO, 34), fill=LCD_INK)
        ft = font(MONO, 64); n = int(max(0, t - t0) * rate); txt = msg[:n] + ("_" if int(t * 3) % 2 == 0 else " ")
        lines = txt.split("\n"); lh = int(ft.size * 1.35); y0 = (H - lh * max(3, msg.count("\n") + 1)) // 2
        for i, ln in enumerate(lines): dr.text((80, y0 + i * lh), ln, font=ft, fill=LCD_INK)
        if extra: extra(dr, t)
        a = np.array(im).astype(np.float32)
        if t < 0.5: a = np.roll(a, int(8 * math.sin(t * 80)), axis=1)   # vibración al entrar
        return a * (0.55 + 0.45 * VIG)
    return f
def bateria(pct):
    def d(dr, t):
        if t < 1.6: return
        x, y, w, h = W - 330, 46, 190, 70
        dr.rounded_rectangle((x, y, x + w, y + h), 10, outline=LCD_INK, width=6); dr.rectangle((x + w + 3, y + 22, x + w + 15, y + h - 22), fill=LCD_INK)
        dr.rectangle((x + 12, y + 12, x + 12 + int((w - 24) * pct / 100), y + h - 12), fill=(150, 40, 40))
        dr.text((x - 120, y + 8), f"{pct} %", font=font(MONO, 44), fill=LCD_INK)
    return d
def glitch_cut(f, t_cut):
    # Plano 29: el mensaje de Nova se corta con interferencia y entra el anónimo.
    def g(t):
        if t < t_cut:
            n = RNG.integers(0, 255, (H // 6, W // 6), dtype=np.uint8).repeat(6, 0).repeat(6, 1)[..., None]
            k = 0.35 + 0.4 * (int(t * 20) % 2)
            return np.clip(np.full((H, W, 3), LCD_BG, np.float32) * (1 - k) + n * k, 0, 255)
        return f(t - t_cut)
    return g
def error410(t):
    if t < 0.35 or 0.95 < t < 1.1:
        n = RNG.integers(0, 255, (H // 4, W // 4), dtype=np.uint8).repeat(4, 0).repeat(4, 1)
        return np.repeat(n[..., None], 3, 2)
    im = Image.new("RGB", (W, H), (16, 24, 32))
    if t < 1.75:
        dr = ImageDraw.Draw(im); ft = font(MONO, 120); txt = "ERROR 410"; tw = dr.textlength(txt, font=ft); dx = 6 if int(t * 12) % 3 == 0 else 0
        dr.text(((W - tw) / 2 + dx, H / 2 - 72), txt, font=ft, fill=(226, 76, 85))
        dr.text(((W - tw) / 2 - dx, H / 2 - 72), txt, font=ft, fill=(131, 230, 203) if dx else (226, 76, 85))
    return np.array(im)
def titulo(t, sub="Restauración de fábrica", d=3.0):
    im = Image.new("RGB", (W, H), (16, 24, 32)); dr = ImageDraw.Draw(im)
    a1 = min(1, max(0, (t - 0.3) / 0.4)); a2 = min(1, max(0, (t - 0.7) / 0.4)); out = min(1, max(0, (d - t) / 0.3))
    f1, f2 = font(LATO, 130), font(LATO_M, 58)
    def c(rgb, a): return tuple(int(16 + (v - 16) * a * out) for v in rgb)
    dr.text(((W - dr.textlength("LOS OBSOLETOS", font=f1)) / 2, H / 2 - 130), "LOS OBSOLETOS", font=f1, fill=c((131, 230, 203), a1))
    dr.text(((W - dr.textlength(sub, font=f2)) / 2, H / 2 + 40), sub, font=f2, fill=c((215, 183, 123), a2))
    return np.array(im)

def tarjetas():
    z = "No estás obsoleto.\nQuieren que desaparezcas.\nBusca a Zero."
    write_video("p09_lcd_busca_a_zero.mp4", lcd("MENSAJE NUEVO · NÚMERO DESCONOCIDO", z), W, H, int(4.5 * FPS))
    write_video("p24_lcd_nova.mp4", lcd("MENSAJE NUEVO · NOVA", "¿Llegaste bien?\nMe queda un 12 %.", bateria(12)), W, H, int(3.4 * FPS))
    write_video("p29_lcd_no_te_restauren.mp4", glitch_cut(lcd("MENSAJE NUEVO · NÚMERO DESCONOCIDO", "No dejes\nque te restauren.", rate=16), 0.5), W, H, int(4.2 * FPS))
    write_video("p31_error410.mp4", error410, W, H, int(2.0 * FPS))
    write_video("p32_titulo.mp4", titulo, W, H, int(3.0 * FPS))

# ---------------- pantallas de los parraques (4:3, blanco y negro, recreaciones ORIGINALES) ----------------
PW, PH = 960, 720
yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32)
PVIG = np.clip(1 - 0.9 * np.clip(np.sqrt(((xx - PW / 2) / (PW / 2)) ** 2 + ((yy - PH / 2) / (PH / 2)) ** 2) - 0.45, 0, 1), 0, 1)
def film(g, t, seed):
    # grano, rayas, parpadeo y viñeta de cine antiguo
    r = np.random.default_rng(seed + int(t * FPS))
    g = g * (0.9 + 0.1 * r.random()) + r.normal(0, 14, g.shape)
    for _ in range(r.integers(0, 3)): x = r.integers(0, PW); g[:, x:x + 2] += 60
    g = g * PVIG
    return np.repeat(np.clip(g, 0, 255)[..., None], 3, 2)
def device_silhouette(dr, x, y, s, head="tv", hat=True, fill=0):
    # silueta de aparato con sombrero (no es ningún personaje real)
    if head == "tv": dr.rounded_rectangle((x - 40 * s, y - 70 * s, x + 40 * s, y - 10 * s), 8 * s, fill=fill)
    else: dr.ellipse((x - 32 * s, y - 72 * s, x + 32 * s, y - 8 * s), fill=fill)
    if hat:
        dr.rectangle((x - 58 * s, y - 74 * s, x + 58 * s, y - 66 * s), fill=fill); dr.rounded_rectangle((x - 32 * s, y - 108 * s, x + 32 * s, y - 70 * s), 6 * s, fill=fill)
    dr.polygon([(x - 38 * s, y - 6 * s), (x + 38 * s, y - 6 * s), (x + 52 * s, y + 150 * s), (x - 52 * s, y + 150 * s)], fill=fill)   # gabardina
    dr.rectangle((x - 30 * s, y + 150 * s, x - 12 * s, y + 210 * s), fill=fill); dr.rectangle((x + 12 * s, y + 150 * s, x + 30 * s, y + 210 * s), fill=fill)
def western(t):
    im = Image.new("L", (PW, PH), 0); dr = ImageDraw.Draw(im)
    for y in range(PH): dr.line((0, y, PW, y), fill=int(225 - 120 * y / PH) if y < 430 else 150)   # cielo y polvo
    dr.ellipse((620, 250, 720, 350), fill=245)                                                     # sol bajo
    for x0, w0, h0 in [(30, 140, 150), (190, 110, 120), (760, 170, 170)]:                          # fachadas del pueblo
        dr.rectangle((x0, 430 - h0, x0 + w0, 430), fill=60); dr.rectangle((x0 + w0 // 3, 430 - 60, x0 + w0 // 3 + 26, 430), fill=25)
    x = 300 + 90 * t; device_silhouette(dr, x, 380 + 4 * math.sin(t * 9), 1.0, "tv", True, 15)    # forastero que avanza
    tx = 900 - 330 * t; r = 26; dr.ellipse((tx - r, 520 - r, tx + r, 520 + r), outline=40, width=5)   # matojo rodando
    dr.line((tx - r * math.cos(t * 9), 520 - r * math.sin(t * 9), tx + r * math.cos(t * 9), 520 + r * math.sin(t * 9)), fill=40, width=3)
    return film(np.array(im.filter(ImageFilter.GaussianBlur(1.2)), np.float32), t, 1984)
def romance(t, d=2.5):
    im = Image.new("L", (PW, PH), 0); dr = ImageDraw.Draw(im)
    for y in range(PH): dr.line((0, y, PW, y), fill=int(70 + 50 * (1 - abs(y - 300) / 400)))
    dr.rectangle((470, 60, 482, 640), fill=20); dr.ellipse((440, 30, 512, 80), fill=250)          # farola al fondo
    cone = Image.new("L", (PW, PH), 0); ImageDraw.Draw(cone).polygon([(476, 60), (230, 700), (720, 700)], fill=80)
    p = min(1, t / (d * 0.75)); e = p * p * (3 - 2 * p)                                            # se acercan despacio
    lean = 9 * e                                                                                   # y se inclinan el uno hacia el otro
    figs = Image.new("L", (PW, PH), 255)
    for side in (-1, 1):
        lay = Image.new("L", (PW, PH), 255); ld = ImageDraw.Draw(lay)
        x = 476 + side * (170 - 112 * e); fy = 690                                                  # pies
        if side < 0:   # él: aparato de pantalla cuadrada, sombrero de ala y gabardina
            device_silhouette(ld, x, fy - 270, 1.3, "tv", True, 8)
        else:          # ella: cabeza redonda, pamela de ala ancha y abrigo largo
            device_silhouette(ld, x, fy - 255, 1.2, "round", False, 8)
            ld.ellipse((x - 70, fy - 352, x + 70, fy - 326), fill=8); ld.ellipse((x - 34, fy - 380, x + 34, fy - 340), fill=8)
        lay = lay.rotate(side * lean, center=(x, fy), resample=Image.BICUBIC, fillcolor=255)
        figs = Image.fromarray(np.minimum(np.array(figs), np.array(lay)))
    g = np.minimum(np.array(im, np.float32) + np.array(cone.filter(ImageFilter.GaussianBlur(30)), np.float32), np.array(figs, np.float32) + 0)
    fog = np.sin(xx / 90 + t * 0.8) * np.cos(yy / 70 - t * 0.5) * 18 + 25                      # niebla que se mueve
    g = np.array(Image.fromarray(np.clip(g, 0, 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.5)), np.float32) + fog
    if t > d - 0.6:                                                                                # iris a negro al besarse
        r = np.sqrt((xx - 476) ** 2 + (yy - 330) ** 2); R = 700 * max(0.0, (d - t) / 0.6) + 140
        g *= np.clip((R - r) / 60, 0, 1)
    return film(g, t, 1942)
def parraques():
    write_video("p05_pantalla_western.mp4", western, PW, PH, int(2.0 * FPS))
    write_video("p26_pantalla_romance.mp4", romance, PW, PH, int(2.5 * FPS))

# ---------------- efectos de sonido (sintetizados, originales) ----------------
def save(name, x):
    x = np.clip(x / max(1e-9, np.abs(x).max()) * 0.8, -1, 1); s = (x * 32767).astype(np.int16)
    with wave.open(str(OUT/name), "wb") as w: w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(s.tobytes())
    print("ok", name)
def T(d): return np.arange(int(d * SR)) / SR
def env(t, a, r): return np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / r)
def lowpass(x, k): return np.convolve(x, np.ones(k) / k, "same")
def noise(d, seed=0): return np.random.default_rng(seed).normal(0, 1, len(T(d)))
def sfx():
    t = T(30); amb = lowpass(noise(30, 1), 200) * 0.6 + 0.08 * np.sin(2 * np.pi * 50 * t)          # sala: aire y zumbido
    for k in range(30): i = int(k * SR); amb[i:i + 300] += np.random.default_rng(k).normal(0, 1, 300) * np.exp(-np.arange(300) / 40) * 1.5   # reloj
    save("amb_biblioteca_30s.wav", amb)
    t = T(1.2); door = np.sin(2 * np.pi * (180 + 60 * np.sin(t * 3)) * t) * env(t, 0.05, 0.4) * 0.4 + lowpass(noise(1.2, 3), 30) * env(t, 0.01, 0.15) * (t > 0.9)
    save("puerta_madera.wav", door)
    st = np.zeros(int(1.0 * SR))
    for k, t0 in enumerate([0.1, 0.55]): i = int(t0 * SR); st[i:i + 2400] += lowpass(noise(0.05, 10 + k), 6) * np.exp(-np.arange(2400) / 300)
    save("pasos_plastico.wav", st)
    t = T(0.45); f = 300 + 900 * (t / 0.45); jump = np.sign(np.sin(2 * np.pi * np.cumsum(f) / SR)) * 0.3 * (t < 0.3)
    i = int(0.35 * SR); jump[i:i + 3000] += lowpass(noise(3000 / SR, 4), 20) * np.exp(-np.arange(3000) / 500) * 3
    save("glitch_salto_8bit.wav", jump)
    t = T(2.0); vib = np.sin(2 * np.pi * 150 * t) * ((t % 0.5) < 0.18) * (t < 1.6)
    save("vibracion.wav", vib)
    notes = [988, 1319, 1175, 1568, 1319]; pt = np.concatenate([np.sign(np.sin(2 * np.pi * n * T(0.11))) * 0.25 for n in notes])   # politono original
    save("politono_nova.wav", pt)
    t = T(2.6); stat = noise(2.6, 7) * (0.5 + 0.5 * (np.sin(t * 30) > 0)) + 0.3 * np.sin(2 * np.pi * 15750 / 4 * t)
    save("interferencia.wav", stat)
    # armónica western: motivo original de 5 notas con vibrato
    mel = [(392, .3), (440, .2), (494, .5), (440, .25), (392, .6)]; harm = []
    for f0, d in mel:
        tt = T(d); ff = f0 * (1 + 0.012 * np.sin(2 * np.pi * 6 * tt))
        ph = 2 * np.pi * np.cumsum(ff) / SR; harm.append((np.sin(ph) + .5 * np.sin(2 * ph) + .3 * np.sin(3 * ph)) * env(tt, .04, d * 2) + lowpass(noise(d, int(f0)), 4) * .05)
    save("armonica_western.wav", np.concatenate(harm))
    # piano romántico: arpegio original (Do - La m - Fa - Sol)
    pno = np.zeros(int(3.0 * SR))
    for k, f0 in enumerate([262, 330, 392, 523, 220, 262, 330, 440, 175, 220, 262, 349]):
        i = int(k * 0.22 * SR); tt = T(1.6); x = sum(np.sin(2 * np.pi * f0 * h * tt) / h ** 1.5 for h in (1, 2, 3, 4)) * env(tt, .005, .6)
        pno[i:i + len(x)] += x[:len(pno) - i]
    save("piano_romantico.wav", pno)
    t = T(0.04); save("tecla_lcd.wav", np.sin(2 * np.pi * 1900 * t) * env(t, .001, .01))

if __name__ == "__main__":
    what = sys.argv[1] if len(sys.argv) > 1 else "todo"
    if what in ("todo", "tarjetas"): tarjetas()
    if what in ("todo", "parraques"): parraques()
    if what in ("todo", "sfx"): sfx()
