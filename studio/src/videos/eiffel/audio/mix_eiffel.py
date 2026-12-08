"""Synthesize 1925 Parisian caper score + frame-synced SFX and mix with voice.wav -> mix.wav."""
import json
import math
import os
import re
import wave
import numpy as np

SR = 48000
FPS = 30
HERE = os.path.dirname(os.path.abspath(__file__))
EIFFEL_DIR = os.path.dirname(HERE)
WORDS_PATH = os.path.join(EIFFEL_DIR, "words.json")
VOICE_PATH = os.path.join(HERE, "voice.wav")
OUT_PATH = os.path.join(HERE, "mix.wav")


def read_wav_f64(path):
    with wave.open(path, "rb") as w:
        ch = w.getnchannels()
        sr = w.getframerate()
        n = w.getnframes()
        raw = w.readframes(n)
    arr = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768.0
    arr = arr.reshape(-1, ch)
    if ch == 1:
        arr = np.repeat(arr, 2, axis=1)
    assert sr == SR, f"Expected {SR} Hz, got {sr}"
    return arr


def write_wav_s16(path, stereo):
    clipped = np.clip(stereo, -0.98, 0.98)
    data = (clipped * 32767.0).astype(np.int16)
    with wave.open(path, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(data.tobytes())


def find_word_frame(words, pattern, min_idx, fallback_s):
    rx = re.compile(pattern, re.I)
    for i in range(min_idx, len(words)):
        clean = re.sub(r"[^a-zA-Z0-9']", "", words[i]["w"])
        if rx.match(clean):
            return i + 1, max(0, round(words[i]["s"] * FPS) - 2)
    return min_idx, round(fallback_s * FPS)


def add_stereo(buf, t0, sig, gain=1.0, pan=0.0):
    i0 = int(t0 * SR)
    if i0 >= len(buf) or i0 + len(sig) <= 0:
        return
    a = max(0, i0)
    b = min(len(buf), i0 + len(sig))
    sa = a - i0
    sb = b - i0
    gl = gain * math.sqrt(0.5 * (1.0 - pan))
    gr = gain * math.sqrt(0.5 * (1.0 + pan))
    buf[a:b, 0] += sig[sa:sb] * gl
    buf[a:b, 1] += sig[sa:sb] * gr


def note_pluck(freq, dur, bright=1.0):
    t = np.arange(int(dur * SR)) / SR
    env = np.minimum(1.0, t / 0.008) * np.exp(-t * 5.2)
    sig = (
        np.sin(2 * np.pi * freq * t)
        + 0.45 * bright * np.sin(4 * np.pi * freq * t)
        + 0.2 * bright * np.sin(6 * np.pi * freq * t)
    )
    return sig * env * 0.55


def accordion_chord(freqs, dur):
    t = np.arange(int(dur * SR)) / SR
    env = np.minimum(1.0, t / 0.03) * np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.05))
    sig = np.zeros_like(t)
    for f in freqs:
        sig += 0.6 * np.sin(2 * np.pi * f * t) + 0.3 * np.sin(2 * np.pi * (f * 1.003) * t) + 0.2 * np.sin(4 * np.pi * f * t)
    return sig * env / max(len(freqs), 1)


def brush_snare(dur=0.14, rng=None):
    rng = rng or np.random.default_rng(1)
    t = np.arange(int(dur * SR)) / SR
    noise = rng.uniform(-1.0, 1.0, len(t))
    # Simple high-pass feel via diff
    hp = np.concatenate([[0.0], np.diff(noise)]) * 0.55
    return hp * np.exp(-t * 28.0)


def kick_thump(dur=0.22):
    t = np.arange(int(dur * SR)) / SR
    phase = 2 * np.pi * np.cumsum((95.0 * np.exp(-t * 24.0) + 46.0) / SR)
    return np.sin(phase) * np.exp(-t * 17.0)


def whistle_sfx(dur=0.48):
    t = np.arange(int(dur * SR)) / SR
    trill = 2650.0 + 180.0 * np.sin(2 * np.pi * 24.0 * t)
    phase = 2 * np.pi * np.cumsum(trill / SR)
    env = np.minimum(1.0, t / 0.02) * np.minimum(1.0, np.maximum(0.0, (dur - t) / 0.05))
    return (np.sin(phase) + 0.25 * np.sin(2 * phase)) * env


def coin_chime(dur=0.45):
    t = np.arange(int(dur * SR)) / SR
    return (np.sin(2 * np.pi * 1567.98 * t) * 0.6 + np.sin(2 * np.pi * 2349.32 * t) * 0.4) * np.exp(-t * 10.5)


def whoosh_sfx(dur=0.35, rng=None):
    rng = rng or np.random.default_rng(2)
    t = np.arange(int(dur * SR)) / SR
    n = rng.uniform(-1.0, 1.0, len(t))
    # Smooth noise into a soft air sweep
    win = np.ones(18) / 18.0
    sw = np.convolve(n, win, mode="same")
    env = np.sin(np.pi * np.clip(t / dur, 0.0, 1.0)) ** 1.5
    return sw * env


def main():
    with open(WORDS_PATH, "r", encoding="utf-8") as f:
        words = json.load(f)
    voice_raw = read_wav_f64(VOICE_PATH)
    last_e = words[-1]["e"] if words else 60.0
    total_frames = max(300, math.ceil((last_e + 0.7) * FPS))
    dur = total_frames / FPS
    n_samples = round(dur * SR)

    voice = np.zeros((n_samples, 2), dtype=np.float64)
    m = min(n_samples, len(voice_raw))
    voice[:m] = voice_raw[:m]

    # Locate key cue frames matching story.ts
    idx2, f2 = find_word_frame(words, r"^paris$", 6, 5.5)
    idx3, f3 = find_word_frame(words, r"^victor$", idx2, 12.5)
    idx4, f4 = find_word_frame(words, r"^he$", idx3, 18.5)
    idx5, f5 = find_word_frame(words, r"^to$", idx4, 24.5)
    idx6, f6 = find_word_frame(words, r"^one$", idx5, 30.0)
    idx7, f7 = find_word_frame(words, r"^luckily$", idx6, 35.5)
    idx8, f8 = find_word_frame(words, r"^unluckily$", idx7, 39.5)
    idx9, f9 = find_word_frame(words, r"^it('?s)?$", idx8, 42.5)
    idx10, f10 = find_word_frame(words, r"^months$", idx9, 49.0)
    idx11, f11 = find_word_frame(words, r"^that$", idx10, 55.0)

    _, forge_pop_f = find_word_frame(words, r"^stationery$", idx3, (f3 + 90) / FPS)
    _, bribe_hit_f = find_word_frame(words, r"^bribe$", idx6, (f6 + 90) / FPS)
    _, cop_hit_f = find_word_frame(words, r"^cops$", idx11, (f11 + 45) / FPS)

    # ---- Music: 1925 Parisian Caper (120 BPM = 0.5 s beat, minor-swing bass + accordion + brush snare) ----
    music = np.zeros((n_samples, 2), dtype=np.float64)
    rng = np.random.default_rng(1925)
    # D minor / G7 / C / A7 progression
    prog = [
        (73.42, [293.66, 349.23, 440.00]),   # Dm
        (98.00, [293.66, 392.00, 493.88]),   # G7
        (65.41, [261.63, 329.63, 392.00]),   # C
        (55.00, [277.18, 329.63, 440.00]),   # A7
    ]
    beat = 0.5
    n_beats = int(dur / beat) + 1
    for b in range(n_beats):
        t0 = b * beat
        bar = (b // 4) % 4
        bfreq, chords = prog[bar]
        walk = bfreq * (1.0 if b % 4 == 0 else 1.5 if b % 4 == 1 else 1.189 if b % 4 == 2 else 1.335)
        is_golden = (f8 / FPS) <= t0 < (f11 / FPS)
        is_chase = t0 >= (f11 / FPS)
        g_mult = 0.72 if is_golden else (1.15 if is_chase else 1.0)

        add_stereo(music, t0, note_pluck(walk, 0.44, 0.9 if is_chase else 0.7), gain=0.22 * g_mult, pan=-0.12)
        if b % 2 == 1:
            add_stereo(music, t0, accordion_chord(chords, 0.24), gain=0.14 * g_mult, pan=0.18)
            add_stereo(music, t0, brush_snare(0.14, rng), gain=0.13 * g_mult, pan=-0.2)
        else:
            add_stereo(music, t0, kick_thump(0.20), gain=0.19 * g_mult, pan=0.0)
        if is_chase:
            add_stereo(music, t0 + 0.25, brush_snare(0.1, rng), gain=0.11, pan=0.22)

    # ---- Duck music cleanly under spoken words ----
    duck = np.ones(n_samples, dtype=np.float64)
    for w in words:
        a = max(0, int((w["s"] - 0.08) * SR))
        b = min(n_samples, int((w["e"] + 0.14) * SR))
        duck[a:b] = 0.42
    # Smooth ducking envelope (120 ms moving average)
    win = np.ones(int(0.12 * SR)) / int(0.12 * SR)
    duck_smooth = np.convolve(duck, win, mode="same")
    music *= duck_smooth[:, None]

    # ---- Frame-synced SFX ----
    sfx = np.zeros((n_samples, 2), dtype=np.float64)
    # Flash whoosh at Shot 2 transition
    add_stereo(sfx, f2 / FPS - 0.12, whoosh_sfx(0.35, rng), gain=0.35, pan=0.0)
    # Stamp thump at forged stationery pop
    add_stereo(sfx, forge_pop_f / FPS, kick_thump(0.18), gain=0.32, pan=0.1)
    # Bribe cash/coin chime + briefcase thump
    add_stereo(sfx, bribe_hit_f / FPS, kick_thump(0.22), gain=0.38, pan=-0.1)
    add_stereo(sfx, bribe_hit_f / FPS + 0.04, coin_chime(0.45), gain=0.34, pan=0.15)
    # Shell game coin clink
    add_stereo(sfx, (f9 / FPS) + 1.0, coin_chime(0.35), gain=0.24, pan=0.0)
    add_stereo(sfx, (f9 / FPS) + 2.6, coin_chime(0.35), gain=0.24, pan=0.0)
    # Police whistle + chase whoosh
    add_stereo(sfx, cop_hit_f / FPS, whistle_sfx(0.52), gain=0.32, pan=-0.25)
    add_stereo(sfx, cop_hit_f / FPS + 0.7, whoosh_sfx(0.45, rng), gain=0.28, pan=0.2)

    # ---- Master mix + soft limiter ----
    # Normalize voice RMS to comfortable foreground level
    v_rms = math.sqrt(float(np.mean(voice ** 2)) + 1e-12)
    if v_rms > 1e-4:
        voice *= 0.19 / v_rms

    mix = voice + music * 0.72 + sfx * 0.78
    peak = float(np.max(np.abs(mix)))
    if peak > 0.89:
        mix = np.tanh(mix * (0.95 / peak)) * 0.89
    write_wav_s16(OUT_PATH, mix)
    print(f"[eiffel-mix] wrote {OUT_PATH} ({dur:.2f}s, {total_frames} frames)")


if __name__ == "__main__":
    main()
