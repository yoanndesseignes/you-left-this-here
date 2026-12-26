"""Fabrique tous les sons du site, sauf les vagues (public/sound/waves.mp3).
Rien n'est enregistré : tout est calculé, donc libre de droits.
    python3 scripts/make-sounds.py          (numpy, scipy et ffmpeg requis)
Écrit public/sound/{deep,pad,wind,dust,hits}.mp3 et src/hits.js (la position de chaque bruitage)."""
import json, subprocess, os, sys
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
SR = 44100
rng = np.random.default_rng(7)
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'sound')
T = lambda d: np.arange(int(d * SR)) / SR
def bp(x, lo, hi, n=2): return sosfilt(butter(n, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, f, n=2): return sosfilt(butter(n, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, n=2): return sosfilt(butter(n, f, 'high', fs=SR, output='sos'), x)
def fade(x, a=.002, r=.02):
    x = x.copy(); n, m = int(a * SR), int(r * SR); x[:n] *= np.linspace(0, 1, n); x[-m:] *= np.linspace(1, 0, m) ** 2; return x
def norm(x, peak): return x / (np.abs(x).max() + 1e-9) * peak

# ---------- Boucles : tout y est périodique, la fin rejoint le début ----------
def noise(d, shape):
    """Bruit périodique dont le spectre suit shape(fréquence)."""
    n = int(d * SR); f = np.fft.rfftfreq(n, 1 / SR); a = shape(np.maximum(f, 1))
    s = a * np.exp(2j * np.pi * rng.random(len(f))); s[0] = 0
    x = np.fft.irfft(s, n); return x / x.std()
def lfo(d, cycles, lo=0, hi=1, ph=None):
    ph = rng.random() * 2 * np.pi if ph is None else ph
    return lo + (hi - lo) * (.5 + .5 * np.sin(2 * np.pi * cycles * np.arange(int(d * SR)) / int(d * SR) + ph))
def tone(d, f, ph=None):
    n = int(d * SR); k = round(f * d); ph = rng.random() * 6.28 if ph is None else ph
    return np.sin(2 * np.pi * k * np.arange(n) / n + ph)
def loop_add(buf, x, at):
    idx = (np.arange(x.shape[-1]) + int(at * SR)) % buf.shape[1]
    for c in range(2): np.add.at(buf[c], idx, x if x.ndim == 1 else x[c])
band = lambda f, c, w: np.exp(-(np.log2(f / c) / w) ** 2)

def deep(d=24):
    b = np.zeros((2, int(d * SR)))
    for c in range(2):
        b[c] += .5 * noise(d, lambda f: f ** -1.1 * (f > 24) / (1 + (f / 150) ** 3)) * lfo(d, 2, .6, 1)
        b[c] += .13 * noise(d, lambda f: band(f, 330, .8)) * lfo(d, 3, .15, 1)
        b[c] += .035 * noise(d, lambda f: band(f, 1100, .7)) * lfo(d, 5, .0, 1)
    # Coques qui grincent au loin : des modes graves qui glissent, noyés dans la réverbération
    ir = np.exp(-T(3.2) * 2.1); wet = [lp(rng.standard_normal(len(ir)) * ir, 900) for _ in range(2)]
    for at, f0, g in ((3.2, 92, .9), (10.4, 71, 1.), (17.6, 118, .7)):
        t = T(2.6); bend = f0 * (1 + .10 * np.sin(2.1 * t) - .06 * t)
        ph = 2 * np.pi * np.cumsum(bend) / SR; rough = 1 + .5 * np.sin(2 * np.pi * (17 + 5 * np.sin(t * 2)) * t)
        x = sum(np.sin(ph * r + i) / (1 + i) for i, r in enumerate((1, 2.02, 2.97, 4.6, 6.1))) * rough * np.sin(np.pi * t / 2.6) ** 2
        y = np.stack([fftconvolve(x, w) for w in wet]); loop_add(b, y / np.abs(y).max() * .55 * g, at)
    return b
def pad(d=32):
    """Une nappe grave en ré mineur : chaque note respire à son propre rythme."""
    b = np.zeros((2, int(d * SR)))
    for f, g, cyc in ((73.42, .55, 2), (110, .5, 3), (146.83, .42, 5), (174.61, .30, 4), (220, .26, 7), (329.63, .15, 3), (440, .07, 5), (587.33, .045, 4)):
        env = lfo(d, cyc, .0, 1) ** 1.6
        for c in range(2):
            for det in (-.0035, .0, .004):
                for h, a in ((1, 1), (2, .28), (3, .10)): b[c] += g * a * env * tone(d, f * h * (1 + det * (1 if c else -1)))
    air = noise(d, lambda f: band(f, 900, 1)) * lfo(d, 4, 0, 1)
    return b + .05 * np.stack([air, np.roll(air, SR // 60)])
def wind(d=18):
    out = []
    for c in range(2):
        x = sum(g * noise(d, lambda f, q=q: band(f, q, .55)) * lfo(d, k, .05, 1, ph + c * .7) ** 2 for q, g, k, ph in ((260, 1, 2, 0), (520, .8, 3, 1), (980, .5, 5, 2.2), (1900, .18, 7, 4)))
        out.append(x)
    return np.stack(out)
def dust(d=28):
    """Les particules : un voile très doux, des notes tenues dans l'aigu qui montent et s'effacent."""
    b = np.zeros((2, int(d * SR)))
    for f, g, cyc in ((293.66, .5, 3), (440, .42, 4), (587.33, .34, 5), (698.46, .22, 3), (880, .16, 6), (1318.5, .06, 5)):
        for c in range(2):
            env = lfo(d, cyc, 0, 1) ** 2
            for det in (-.0025, .0, .003): b[c] += g * env * tone(d, f * (1 + det * (1 if c else -1)))
    return b + .08 * np.stack([noise(d, lambda f: band(f, 1500, .9)) * lfo(d, 4, .1, 1) for _ in range(2)])

# ---------- Bruitages ----------
def modal(d, f0, ratios, decay, damp=1., hit=.004, hard=6000, body=.5):
    """Un objet qu'on frappe : ses modes propres, et le claquement du choc."""
    t = T(d); x = np.zeros_like(t)
    for i, r in enumerate(ratios):
        f = f0 * r * (1 + .012 * rng.standard_normal())
        if f < 15000: x += np.sin(2 * np.pi * f * t + rng.random() * 6) * np.exp(-t * decay * (1 + damp * i)) * (.5 + .5 * rng.random()) / (1 + .35 * i)
    k = rng.standard_normal(len(t)) * np.exp(-t / hit)
    x = x / (np.abs(x).max() + 1e-9) + body * lp(k, hard) / (np.abs(lp(k, hard)).max() + 1e-9)
    return fade(x, .0008, .03)
def crackle(d, n, lo, hi, dec):
    x = np.zeros(int(d * SR))
    for _ in range(n):
        at = int((rng.random() ** 1.8) * (d - .03) * SR); t = T(.02)
        g = rng.random() ** 2 * np.sin(2 * np.pi * (lo + (hi - lo) * rng.random()) * t) * np.exp(-t * dec); x[at:at + len(g)] += g
    return x
def bubble(f, d=.09, up=.5):
    t = T(d); return np.sin(2 * np.pi * np.cumsum(f * (1 + up * (t / d) ** 2)) / SR) * np.exp(-t * 38) * (1 - np.exp(-t * 900))
def bubbles(d, n, lo, hi):
    x = np.zeros(int((d + .2) * SR))
    for _ in range(n):
        b = bubble(lo * (hi / lo) ** rng.random(), .05 + .09 * rng.random()) * rng.random() ** 1.3; at = int(rng.random() ** 1.3 * d * SR); x[at:at + len(b)] += b
    return fade(x, .002, .05)
def sweep(d, f1, f2, env, q=.7):
    """Bruit filtré dont la hauteur glisse de f1 à f2."""
    n = int(d * SR); w = rng.standard_normal(n); t = np.linspace(0, 1, n); x = np.zeros(n); g = 24
    for i in range(g):
        c = i / (g - 1); f = f1 * (f2 / f1) ** c
        x += bp(w, f / 2 ** (q / 2), min(f * 2 ** (q / 2), 20000)) * np.maximum(0, 1 - np.abs(t - c) * (g - 1))
    return x * env(t)

S = {}
def add(name, takes, peak): S[name] = [norm(x, peak) for x in takes]
add('plastic', [crackle(.16, 14, 900, 4200, 260) * .5 + np.pad(modal(.16, f, (1, 1.7, 2.6, 3.9), 46, .7, .003, 4500, .8), (0, 0)) for f in (330, 400, 470)], .62)
add('drum', [modal(1.1, f, (1, 1.52, 2.31, 2.94, 3.87, 5.2, 7.1), 5.2, .55, .006, 2600, .55) for f in (96, 112, 131)], .85)
add('can', [modal(.34, f, (1, 1.62, 2.43, 3.8, 5.3, 6.7), 19, .3, .002, 9000, .5) + .25 * crackle(.34, 10, 2500, 7000, 300) for f in (720, 860)], .5)
add('glass', [modal(.8, f, (1, 2.32, 4.25, 6.63), 8.5, .8, .0012, 12000, .25) for f in (1480, 1720)], .42)
add('rubber', [modal(.32, f, (1, 1.9, 2.8), 21, .9, .012, 900, .9) for f in (88, 118)], .85)
add('soft', [fade(lp(rng.standard_normal(int(.3 * SR)), 1500) * np.exp(-T(.3) * 19), .012, .08) + .3 * crackle(.3, 60, 1500, 6000, 420) for _ in range(2)], .5)
add('container', [fade(modal(2.6, 47, (1, 1.41, 2.2, 2.9, 3.7, 5.1, 6.6, 8.3), 1.9, .4, .012, 1500, .5) , .001, .4)], .95)
add('drop', [fade(np.concatenate([norm(bubble(f, .16, .9), 1), np.zeros(int(.02 * SR))]) , .001, .03) for f in (420, 560, 690)], .4)
add('bubbles', [bubbles(d, n, 260, 1500) for d, n in ((.8, 9), (1.3, 18), (.5, 5))], .5)
env = lambda t: np.minimum(t / .05, 1) * np.exp(-t * 2.6)
pl = sweep(2.8, 5200, 170, env); pl = norm(pl, .8); bb = norm(bubbles(2.1, 80, 180, 1300), .55); t = T(2.8)
pl[int(.18 * SR):int(.18 * SR) + len(bb)] += bb[:len(pl) - int(.18 * SR)]; pl += .75 * np.sin(2 * np.pi * np.cumsum(34 + 60 * np.exp(-t * 7)) / SR) * np.exp(-t * 3)
add('plunge', [fade(pl, .004, .4)], .95)
add('rise', [fade(sweep(2.2, 200, 4200, lambda t: t ** 1.6 * np.exp(-np.maximum(t - .72, 0) * 13)), .05, .2)], .6)
def felt(f=293.66, d=4.2):
    """Une note de piano feutré : le marteau est mou, les aigus s'éteignent vite."""
    t = T(d); x = np.zeros_like(t)
    for h, a, dec in ((1, 1, 1.0), (2.003, .32, 1.9), (3.01, .11, 3.2), (4.03, .04, 5)):
        for det in (-.0001, .00015): x += a * np.sin(2 * np.pi * f * h * (1 + det) * t) * np.exp(-t * dec)
    thump = lp(rng.standard_normal(len(t)) * np.exp(-t * 60), 320)
    return fade((x * (1 - np.exp(-t * 170)) + .35 * thump / np.abs(thump).max()), .003, .8)
add('felt', [felt()], .6)
def breath(d=3.2):
    """Un objet qui s'en va en poussière : un souffle qui descend et se perd."""
    env = lambda u: (1 - np.exp(-u * 11)) * np.exp(-u * 3.4)
    return fade(lp(sweep(d, 1500, 240, env, 1.5), 2600), .03, .8)
add('breath', [breath(), breath(3.6)], .5)
t = T(3.4); sw = sum(np.sin(2 * np.pi * f * t + i) * a for i, (f, a) in enumerate(((73.42, 1), (110, .7), (146.83, .5), (220, .22), (329.63, .1))))
add('swell', [fade(sw * (1 - np.exp(-t * 7)) * np.exp(-t * 1.5), .01, .5)], .6)
add('tick', [modal(.05, f, (1, 2.7), 150, .5, .001, 7000, .5) for f in (1250, 1450, 1650)], .3)
add('button', [modal(.14, 520, (1, 2.01), 40, .6, .002, 3000, .25)], .4)

def reed(d, pitch, body, env, seed, slope, rough, air, jitter=.006, cut=11000):
    """Le sifflet d'un jouet : une anche riche en harmoniques, vue à travers une petite cavité.
    pitch, env : (instants, valeurs). body : résonances [(ligne de fréquence, largeur, force)]."""
    n = int(d * SR); u = np.linspace(0, 1, n); r = np.random.default_rng(seed); line = lambda l: np.interp(u, *l)
    j = sosfilt(butter(2, 60, 'low', fs=SR, output='sos'), r.standard_normal(n + 4000))[4000:]; j /= np.abs(j).max() + 1e-9
    f = np.exp(np.interp(u, pitch[0], np.log(pitch[1]))) * (1 + jitter * j); ph = 2 * np.pi * np.cumsum(f) / SR; x = np.zeros(n)
    for k in range(1, 60):
        q = k * f
        if q.min() > cut: break
        x += np.sin(k * ph + .3 * k * k) * k ** -slope * sum(g / (1 + ((q - line(l)) / w) ** 2) for l, w, g in body) * np.clip((cut - q) / 2000, 0, 1)
    x *= 1 - rough * (.5 + .5 * np.sin(ph / 2))
    return (x / np.abs(x).max() + air * bp(r.standard_normal(n), 1500, 7000)) * line(env)
def squeak(k, seed):
    """Le canard de bain : un couinement quand on appuie, un autre qui redescend quand on relâche."""
    body = [(((0, 1), (1500, 1900)), 700, 1), (((0, 1), (3400, 3900)), 800, .7)]
    press = reed(.15, ((0, .15, .6, 1), (k * 820, k * 1180, k * 1320, k * 1260)), body, ((0, .05, .8, 1), (0, 1, .9, 0)), seed, .35, .25, .05)
    back = reed(.12, ((0, .3, 1), (k * 1560, k * 1500, k * 1120)), body, ((0, .1, .6, 1), (0, .6, .45, 0)), seed + 5, .5, .2, .12)
    return fade(np.concatenate([press, np.zeros(int(.05 * SR)), back]), .002, .002)
add('squeak', [squeak(k, i) for k, i in ((1, 1), (1.07, 2), (.95, 3))], .36)

def write(name, x, rate, ch):
    x = np.atleast_2d(x); raw = (np.clip(x, -1, 1).T * 32767).astype('<i2').tobytes()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 's16le', '-ar', str(SR), '-ac', str(ch), '-i', '-', '-b:a', rate, os.path.join(OUT, name + '.mp3')], input=raw, check=True)
for name, f, rms, rate in (('deep', deep, .16, '80k'), ('pad', pad, .13, '80k'), ('wind', wind, .13, '64k'), ('dust', dust, .09, '80k')):
    x = f(); x = x / x.std() * rms; m = np.abs(x).max()
    if m > .95: x = np.tanh(x / .95 * 1.1) * .86
    k = SR // 2; x = np.concatenate([x[:, -k:], x, x[:, :k]], 1)   # une demi-seconde de marge de chaque côté pour boucler sans clic
    write(name, x, rate, 2); print(name, 'crête %.2f' % np.abs(x).max(), 'rms %.3f' % x.std())
at, parts, table = 0, [], {}
for name, takes in S.items():
    table[name] = []
    for x in takes:
        table[name].append([round(at / SR, 4), round(len(x) / SR, 4)]); x = np.concatenate([x, np.zeros(int(.08 * SR))]); parts.append(x); at += len(x)
write('hits', np.concatenate(parts), '96k', 1)
with open(os.path.join(OUT, '..', '..', 'src', 'hits.js'), 'w') as f:
    f.write("// Écrit par scripts/make-sounds.py : [début, durée] de chaque prise dans public/sound/hits.mp3, en secondes.\nexport const HITS = " + json.dumps(table).replace('"', '') + ";\n")
print('hits %.1f s' % (at / SR))
