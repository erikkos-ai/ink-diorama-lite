# audio.py — the sound of an Ink Diorama short, made in code (free, no API, no samples).
# Reads sound.json (beds, events keyed to the picture's cue times, music settings) and writes:
#   <out>.wav  = score + SFX + voice, voice-keyed ducking, loudness -14 LUFS (via ffmpeg loudnorm)
#   uv run --with numpy --with scipy python tools/audio.py examples/lighthouse/sound.json out/lighthouse_mix.wav
import json, sys, subprocess, pathlib, tempfile
import numpy as np
from scipy import signal

SR = 48000
cfg_path = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2])
cfg = json.load(open(cfg_path)); DUR = cfg["duration"]; N = int(DUR * SR)
R = np.random.default_rng(7)
db = lambda g: 10 ** (g / 20)
t_ = lambda d: np.arange(int(d * SR)) / SR

def env(n, a=0.005, r=0.2, curve=4.0):
    e = np.ones(n); na = max(1, int(a * SR)); e[:na] = np.linspace(0, 1, na)
    nr = min(n - na, int(r * SR)); e[-nr:] *= np.exp(-curve * np.linspace(0, 1, nr)) if nr > 0 else 1
    return e
def bp(x, lo, hi, order=2): return signal.sosfilt(signal.butter(order, [lo, hi], 'band', fs=SR, output='sos'), x)
def lp(x, f, order=2): return signal.sosfilt(signal.butter(order, f, 'low', fs=SR, output='sos'), x)
def hp(x, f, order=2): return signal.sosfilt(signal.butter(order, f, 'high', fs=SR, output='sos'), x)
def noise(d): return R.standard_normal(int(d * SR))
def norm(x): m = np.max(np.abs(x)) + 1e-9; return x / m

# ---------- sound effects ----------
def sfx_tap(d=0.25): x = bp(noise(d), 1800, 5200) * np.exp(-t_(d) * 60); x += np.sin(2 * np.pi * 900 * t_(d)) * np.exp(-t_(d) * 80) * 0.6; return norm(x)
def sfx_steps(d=1.0, rate=4.2):
    x = np.zeros(int(d * SR))
    for k in np.arange(0, d, 1 / rate):
        s = int(k * SR); h = lp(noise(0.12), 900) * np.exp(-t_(0.12) * 45) * (0.7 + 0.3 * R.random())
        x[s:s + len(h)] += h[:len(x) - s]
    return norm(x)
def sfx_stairs(d=3.7):  # boots on iron steps: a ring on each step
    x = np.zeros(int(d * SR))
    for k in np.arange(0, d, 1 / 3.25):
        s = int(k * SR); tt = t_(0.3); f = 420 + 60 * R.random()
        h = (np.sin(2 * np.pi * f * tt) * 0.4 + np.sin(2 * np.pi * f * 2.71 * tt) * 0.25) * np.exp(-tt * 18) + lp(noise(0.3), 700) * np.exp(-tt * 40)
        x[s:s + len(h)] += h[:len(x) - s]
    return norm(x)
def sfx_ignite(d=2.2):
    tt = t_(d); w = bp(noise(d), 300, 3000) * np.minimum(1, tt * 6) * np.exp(-tt * 2.2)
    hum = (np.sin(2 * np.pi * 110 * tt) + 0.5 * np.sin(2 * np.pi * 220 * tt)) * np.minimum(1, tt * 2) * np.exp(-tt * 0.9) * 0.35
    return norm(w + hum)
def sfx_thunder(d=4.0):
    tt = t_(d); crack = hp(noise(d), 1500) * np.exp(-tt * 25)
    rum = lp(noise(d), 160, 4) * (np.minimum(1, tt * 8) * np.exp(-tt * 0.9)) * (1 + 0.5 * np.sin(2 * np.pi * 3.1 * tt))
    return norm(crack * 0.6 + rum * 3)
def sfx_glass(d=1.6):
    tt = t_(d); x = hp(noise(d), 2500) * np.exp(-tt * 14) * 1.2
    for i in range(22):
        s = int((0.02 + R.random() * 0.9) * SR); f = 2600 + R.random() * 5000; p = t_(0.25)
        h = np.sin(2 * np.pi * f * p) * np.exp(-p * (30 + R.random() * 30)) * 0.5
        x[s:s + len(h)] += h[:len(x) - s]
    return norm(x)
def sfx_whoosh(d=0.7): tt = t_(d); e = np.sin(np.pi * tt / d) ** 2; return norm(bp(noise(d), 400, 2400) * e)
def sfx_engine(d=2.6): tt = t_(d); return norm(lp(noise(d), 300) * (0.6 + 0.4 * np.sign(np.sin(2 * np.pi * 7.5 * tt))) * np.minimum(1, tt * 3) * np.minimum(1, (d - tt) * 3))
def sfx_crowd(d=2.4):
    tt = t_(d); x = np.zeros_like(tt)
    for i in range(6): x += bp(noise(d), 250 + i * 80, 900 + i * 150) * (0.5 + 0.5 * np.sin(2 * np.pi * (2 + R.random() * 3) * tt + R.random() * 6)) ** 2
    return norm(x * np.minimum(1, tt * 3) * np.minimum(1, (d - tt) * 2))
def sfx_creak(d=0.8):
    tt = t_(d); f = 160 + 90 * np.sin(np.pi * tt / d); ph = 2 * np.cumsum(np.pi * f / SR)
    return norm(signal.sawtooth(ph) * (0.5 + 0.5 * np.sign(np.sin(2 * np.pi * 38 * tt))) * np.sin(np.pi * tt / d) ** 2 * 0.6)
def sfx_bell(d=5.5, f0=196.0):  # a big bronze bell: hum, prime, tierce, quint, nominal (+ inharmonic partials)
    tt = t_(d); x = np.zeros_like(tt)
    for ratio, amp, dec in [(0.5, 0.5, 0.35), (1.0, 0.8, 0.6), (1.183, 0.55, 0.9), (1.506, 0.35, 1.2), (2.0, 0.6, 1.0), (2.514, 0.25, 1.8), (2.662, 0.2, 2.0), (3.011, 0.18, 2.4), (4.166, 0.12, 3.2)]:
        x += amp * np.sin(2 * np.pi * f0 * ratio * tt + R.random() * 6) * np.exp(-tt * dec) * (1 + 0.04 * np.sin(2 * np.pi * 4.3 * tt))
    x += bp(noise(d), 1500, 6000) * np.exp(-tt * 60) * 0.5  # strike
    return norm(x)
def sfx_gulls(d):
    x = np.zeros(int(d * SR))
    for k in [0.4, 1.3, 2.6, 3.4]:
        if k >= d: continue
        dd = 0.45; tt = t_(dd); f = 1500 + 700 * np.sin(np.pi * tt / dd) - 600 * tt
        h = np.sin(2 * np.cumsum(np.pi * f / SR)) * np.sin(np.pi * tt / dd) ** 2
        s = int(k * SR); x[s:s + len(h)] += h[:len(x) - s]
    return norm(x)
def bed_waves(d, swell=None):
    tt = t_(d); w = lp(noise(d), 700) * (0.55 + 0.45 * np.sin(2 * np.pi * tt / 6.5) ** 2)
    if swell: a, b, k = swell; s = np.clip((tt - a) / (b - a), 0, 1); w *= 1 + (k ** 0.5 - 1) * s
    return w / (np.std(w) * 4)
def bed_rain(d): tt = t_(d); return bp(noise(d), 2500, 9000) * np.minimum(1, tt * 0.8) / 3

SFX = dict(tap=sfx_tap, steps=sfx_steps, stairs=sfx_stairs, ignite=sfx_ignite, thunder=sfx_thunder, glass=sfx_glass, whoosh=sfx_whoosh,
           engine=sfx_engine, crowd=sfx_crowd, creak=sfx_creak, bell=sfx_bell)

# ---------- score: a slow minor pad + a music-box line, chords on the bar ----------
def score(m):
    tt = t_(DUR); bar = 4 * 60 / m["bpm"]; root = m["root"]
    hz = lambda n: 440 * 2 ** ((n - 69) / 12)
    prog = [[0, 3, 7], [-4, 0, 3], [-2, 2, 5], [-5, -1, 2]]  # i - VI - VII - v (minor)
    pad = np.zeros_like(tt)
    for i in range(int(DUR / bar) + 1):
        s, e = int(i * bar * SR), min(N, int((i + 1) * bar * SR + 0.6 * SR))
        seg = t_((e - s) / SR); en = np.minimum(1, seg / 0.8) * np.minimum(1, (len(seg) / SR - seg) / 0.6)
        for n in prog[i % 4]:
            f = hz(root - 12 + n); pad[s:e] += (np.sin(2 * np.pi * f * seg) + 0.3 * np.sin(2 * np.pi * f * 2.003 * seg)) * en * 0.25
    box = np.zeros_like(tt); beat = bar / 4; mel = [7, 3, 0, 3, 5, 2, -2, 2, 3, 0, -4, 0, 2, -1, -5, -1]
    for j in range(int(DUR / beat)):
        if j % 2 and j % 8 != 7: continue
        f = hz(root + 12 + mel[j % 16]); s = int(j * beat * SR); seg = t_(1.4)
        h = (np.sin(2 * np.pi * f * seg) + 0.25 * np.sin(2 * np.pi * f * 3 * seg)) * np.exp(-seg * 3.2) * 0.22
        box[s:s + len(h)] += h[:N - s]
    x = lp(pad, 2200) + box
    # the storm lifts the score: lower octave rumble after 13 s
    x *= 0.8 + 0.4 * np.clip((tt - 13) / 2, 0, 1)
    return x / (np.max(np.abs(x)) + 1e-9)

mix = np.zeros(N)
def place(x, t0, g):
    s = int(t0 * SR); e = min(N, s + len(x))
    if e > s: mix[s:e] += x[:e - s] * db(g)

for b in cfg.get("beds", []):
    d = b["to"] - b["from"]
    x = bed_waves(d, b.get("swell") and [b["swell"][0] - b["from"], b["swell"][1] - b["from"], b["swell"][2]]) if b["sfx"] == "waves" else bed_rain(d) if b["sfx"] == "rain" else sfx_gulls(d)
    x = x * np.minimum(1, t_(d) / 0.8) * np.minimum(1, (d - t_(d)) / 0.8)
    place(x / (np.max(np.abs(x)) + 1e-9), b["from"], b["gain_db"])
for e in cfg["events"]:
    f = SFX[e["sfx"]]; x = f(e["dur"]) if "dur" in e and e["sfx"] in ("steps", "stairs", "engine", "crowd") else f()
    place(x, e["t"], e["gain_db"])

mus = score(cfg["music"]) * db(cfg["music"]["gain_db"])
tmp = pathlib.Path(tempfile.mkdtemp())
def wav(path, x):
    from scipy.io import wavfile
    wavfile.write(path, SR, (np.clip(x, -1, 1) * 32767).astype(np.int16))
wav(tmp / "fx.wav", mix / max(1, np.max(np.abs(mix)))); wav(tmp / "music.wav", mus)
fxpeak = max(1, np.max(np.abs(mix)))
voice = (cfg_path.parent / cfg["voice"]).resolve()
out.parent.mkdir(parents=True, exist_ok=True)
fc = (f"[0:a]aresample={SR},apad=whole_dur={DUR},asplit=2[v][vk];"
      f"[2:a][vk]sidechaincompress=threshold=0.02:ratio=8:attack=20:release=400[md];"
      f"[1:a]volume={20*np.log10(fxpeak):.2f}dB[fx];"
      f"[v][md][fx]amix=inputs=3:normalize=0:duration=longest,atrim=0:{DUR},loudnorm=I=-14:TP=-1.5:LRA=9[a]")
vin = ["-i", str(voice)] if voice.exists() else ["-f", "lavfi", "-t", str(DUR), "-i", f"anullsrc=r={SR}:cl=mono"]
if not voice.exists(): print(f"no voice file at {voice}: mixing music + SFX only (add your narration and run again)")
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", *vin, "-i", str(tmp / "fx.wav"), "-i", str(tmp / "music.wav"),
                "-filter_complex", fc, "-map", "[a]", "-ar", str(SR), str(out)], check=True)
print("mix ->", out)
