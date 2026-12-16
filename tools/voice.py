#!/usr/bin/env python3
"""voice.py - free narration + word timings for an Ink Diorama story (edge-tts, no account, no API key).

    uv run --with edge-tts python tools/voice.py examples/lighthouse/script.json

script.json:
  {"voice": "en-US-AndrewNeural", "rate": "+0%", "pitch": "+0Hz", "gap": 0.3, "duration": 30.0,
   "lines": [{"text": "The man who kept the lighthouse had never once seen the sea.", "at": 0.15}, ...]}

- "at" (optional, seconds) pins a line's first word to that time. Use it when the picture is already timed
  (like the lighthouse example). A line that doesn't fit before the next "at" is re-spoken a little faster.
- Without "at", lines follow each other with "gap" seconds between them (the normal way for a new story:
  voice first, then time the picture from the words).
- "duration" (optional) = film length; default = last word + 0.6 s.

Writes next to script.json:
  narration.wav         mono 48 kHz
  narration.words.json  {"dur", "lines": [{"text","s","e"}], "words": [{"w","t","e"}]}  (seconds)
and prints a cue sheet (each line's start + end) to copy into story.js.
Needs internet (edge-tts uses Microsoft's free online voices) and ffmpeg.
"""
import asyncio, json, re, subprocess, sys, tempfile, wave
from pathlib import Path

SR = 48000

def run(*a):
    r = subprocess.run(a, capture_output=True)
    if r.returncode: sys.exit(r.stderr.decode()[-800:])

async def speak(text, voice, rate, pitch, mp3):
    import edge_tts
    for attempt in range(4):
        try:
            words = []
            c = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary='WordBoundary')
            with open(mp3, 'wb') as f:
                async for ch in c.stream():
                    if ch['type'] == 'audio': f.write(ch['data'])
                    elif ch['type'] == 'WordBoundary':
                        s = ch['offset'] / 1e7; words.append({'w': ch['text'], 's': s, 'e': s + ch['duration'] / 1e7})
            if words: return words
        except Exception as e:
            print('  edge-tts retry', attempt + 1, e, file=sys.stderr)
            await asyncio.sleep(2 + attempt * 3)
    sys.exit('edge-tts failed (no internet?)')

def pct(rate): return int(re.sub(r'[^\d-]', '', rate) or 0) * (-1 if rate.strip().startswith('-') else 1)

def clip(text, cfg, rate, tmp, i):
    """Speak one line, trim it to its words. Returns (pcm bytes, words relative to the trimmed start)."""
    mp3, wav = tmp / f'l{i}.mp3', tmp / f'l{i}.wav'
    ws = asyncio.run(speak(text, cfg.get('voice', 'en-US-AndrewNeural'), f'{rate:+d}%', cfg.get('pitch', '+0Hz'), mp3))
    a, b = max(0, ws[0]['s'] - 0.03), ws[-1]['e'] + 0.12
    run('ffmpeg', '-y', '-loglevel', 'error', '-ss', f'{a:.3f}', '-t', f'{b - a:.3f}', '-i', str(mp3),
        '-af', 'afade=t=in:d=0.01', '-ac', '1', '-ar', str(SR), '-c:a', 'pcm_s16le', str(wav))
    with wave.open(str(wav)) as w: pcm = w.readframes(w.getnframes())
    # keep the script's own words (with punctuation) when edge splits the same way
    toks = [t for t in text.split() if re.search(r'\w', t)]
    if len(toks) == len(ws):
        for w, t in zip(ws, toks): w['w'] = t
    return pcm, [{'w': w['w'], 't': round(w['s'] - a, 3), 'e': round(w['e'] - a, 3)} for w in ws]

def main():
    if len(sys.argv) < 2: sys.exit(__doc__)
    sp = Path(sys.argv[1]); cfg = json.load(open(sp)); lines = cfg['lines']
    base, gap = pct(cfg.get('rate', '+0%')), cfg.get('gap', 0.3)
    tmp = Path(tempfile.mkdtemp())
    placed, t = [], 0.0
    for i, ln in enumerate(lines):
        start = ln.get('at', t)
        nxt = next((l['at'] for l in lines[i + 1:] if 'at' in l), cfg.get('duration'))
        room = (nxt - start - 0.08) if nxt is not None and 'at' in ln else None
        rate = base
        pcm, ws = clip(ln['text'], cfg, rate, tmp, i)
        for _ in range(3):  # too long for its slot -> say it faster (max +45 %)
            d = len(pcm) / 2 / SR
            if room is None or d <= room or rate >= base + 45: break
            rate = min(base + 45, rate + int((d / room - 1) * 100) + 4)
            pcm, ws = clip(ln['text'], cfg, rate, tmp, i)
        d = len(pcm) / 2 / SR
        if room is not None and d > room: print(f'  ! line {i + 1} is {d:.2f}s but its slot is {room:.2f}s: shorten it', file=sys.stderr)
        placed.append((start, pcm, ws, ln['text'], rate))
        t = start + d + gap
    dur = cfg.get('duration') or round(max(s + len(p) / 2 / SR for s, p, *_ in placed) + 0.6, 2)
    buf = bytearray(int(dur * SR) * 2)
    out = {'dur': dur, 'lines': [], 'words': []}
    for s, pcm, ws, text, rate in placed:
        o = int(s * SR) * 2; pcm = pcm[:max(0, len(buf) - o)]; buf[o:o + len(pcm)] = pcm
        out['lines'].append({'text': text, 's': round(s, 3), 'e': round(s + len(pcm) / 2 / SR, 3)})
        out['words'] += [{'w': w['w'], 't': round(s + w['t'], 3), 'e': round(s + w['e'], 3)} for w in ws]
    with wave.open(str(sp.parent / 'narration.wav'), 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(bytes(buf))
    json.dump(out, open(sp.parent / 'narration.words.json', 'w'), indent=1)
    print(f'narration.wav + narration.words.json -> {sp.parent}  ({dur:.2f} s)')
    for l, (*_, rate) in zip(out['lines'], placed):
        print(f"  {l['s']:6.2f}-{l['e']:6.2f}  {'(' + f'{rate:+d}%' + ') ' if rate != base else ''}{l['text']}")

main()
