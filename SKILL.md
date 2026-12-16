---
name: ink-diorama-lite
description: (Free starter version) Make a 20-60 s vertical animated story Short in the "Ink Diorama" style - a cut-away 3D paper diorama printed in two riso inks (cobalt + signal yellow on paper) with black pen lines on every 3D edge, flat 2D card characters, and ONE continuous camera move with no cuts. Free voice (edge-tts), sound made in code, three.js rendered frame-exact with Playwright + ffmpeg on your own computer. No API keys, no AI video. Use when someone wants an animated story Short, a fable/true-story/what-if cartoon, or says "ink diorama" / "use the ink diorama skill".
---

# Ink Diorama (free starter)

This is the free starter version. The full skill (more props and characters, studio voice, the judge loop,
the full style study, more examples, updates) is in the AI Creator Engine community: https://erikkos.com

One story in, one finished 9:16 Short out: script → free voice + word timings → a diorama world → one
continuous camera move → flat card characters → sound made in code → render → look at the frames.
`SKILL` = this folder. Worked example: `examples/lighthouse/` ("The Keeper Who Never Saw the Sea", 30 s).
Read its `story.js` and `cast.js` before you build anything: every new story copies its structure.

## 0. Setup (first time only)
```bash
cd SKILL && npm install && npx playwright install chromium
```
Also needs Node 20+, `ffmpeg` and `uv` (Mac: `brew install node ffmpeg uv`; Windows: `winget install OpenJS.NodeJS ffmpeg astral-sh.uv`).
Test: `bash tools/make.sh examples/lighthouse 540 2` → `out/lighthouse.mp4` (a quick 540x960 render).

## Rules (what makes it look and sound like this)
1. **First line = a paradox stated as fact.** No setup, no "did you know". ("The man who kept the lighthouse had never once seen the sea.")
2. **"You see," is the turn.** One mystery beat, then "You see," and the real reason in plain words. End on the payoff word.
3. **Ink on the 3D.** Every edge of the world gets a pen line (`engine/ink.js` does it). Characters are flat cards, never outlined twice.
4. **One take.** The camera never cuts. It glides between beats, creeps during holds, kicks on impacts. Put every place the story visits on one path.
5. **Two inks.** paper #EEF0F7, cobalt #4A63FF, deep #2B3A9E, ink #0B0F1E, yellow #FFD43B, coral #FF6A55, green #57A97E, sand #E9D3A0. The hero is the only yellow person. Night is deep cobalt, never black.
6. **Sound:** every visual event gets a soft sound, but no sound on text, nothing that sounds like a gunshot, no clicky beats, and the voice is always the loudest thing.
7. **Look at your frames.** Never hand over a film you haven't checked still by still.

## 1. Script (~3.5 words per second; 30 s ≈ 90-105 words)
Make a new folder: copy `examples/lighthouse/` to `stories/<name>/`. Write `script.json` (same format as the example):
paradox hook → setting in 1-2 lines with real numbers → 3-4 beats that get bigger → it breaks →
everyone does the obvious thing, the hero doesn't → "You see," + the real reason → short payoff.
Every sentence must be drawable: if you can't say what's on screen for a line, rewrite it. Original stories only.
Show the user the script before building.

## 2. Voice + word timings (free)
```bash
uv run --with edge-tts python tools/voice.py stories/<name>/script.json
```
→ `narration.wav` + `narration.words.json` (every word's time) and a printed list of each line's start/end.
For a new story leave out `"at"` (lines just follow each other) and leave out `"duration"`. Other voices:
`"voice": "en-GB-RyanNeural"`, `"en-US-GuyNeural"`, `"en-US-JennyNeural"`; `"rate": "+8%"` for faster.
Then write the **cue sheet**: one time per visual event, taken from the word it shows, 0-3 frames *before* that word.

## 3. World (`story.js` → `build()`)
List the places in story order and lay them next to each other along ONE camera path (lighthouse → stairs inside
the cut-away → lamp room → sea → rocks → town → bell). Cut-aways (an open front, like a doll's house) let the camera
go "inside" without a cut.
- Materials: `toon(color)` only (3-band cel shading; the dark band gets the riso dots automatically).
- Layers: `LAYER.WORLD` (inked, casts shadows), `LAYER.CARDS` (characters), `LAYER.FX` (glows, rain, rings: no ink).
- Light follows the story (dusk → storm night): blend two light sets on a cue (see `DUSK`/`STORM` in the example).
- Set `DURATION` in story.js and `"duration"` in sound.json to the voice length (`dur` in narration.words.json).

## 4. Camera (`kit.js` → `Rail`)
Keys `{t, pos, look, fov}` on story beats; `creep` keeps every hold alive; `kicks` on impacts.
- Moving to a new place = a fast glide (≤1.4 s between keys); a reveal = a slow rise or pull-back (2-4 s).
- Close-ups for emotion lines (fov 28-32, ~2 m from a card); wides for scale (fov 38-42).

## 5. Characters (`cast.js`, kit.js `Pen` + `Card`)
Draw poses on a 600x1000 canvas, feet at y=975: bean heads, mitten hands, dark plum ink, 3-3.5 heads tall.
One pose per acting beat (stand, step, reach, startle, pull, happy). Cards turn to face the camera, get a contact
shadow and take the scene's light. Props they hold are attached to the hand point, never floating.

## 6. Sound (`tools/audio.py`, no samples, no API)
`sound.json`: `beds` (waves, rain, gulls), `events` at cue times (tap, steps, stairs, ignite, thunder, glass, whoosh,
engine, crowd, creak, bell), and a soft minor score. The voice ducks the music; loudness -14 LUFS.

## 7. Render + check
- One still: `node tools/render.mjs stories/<name>/index.html out/x.png --still=12.5 --w=540 --h=960`
- Contact sheet, one frame per second: `node tools/render.mjs stories/<name>/index.html out/sheet --every=1 --w=270 --h=480`
  then `ffmpeg -framerate 1 -i out/sheet/s_%03d.png -vf tile=10x3 out/contact.jpg` and look at it.
- Film: `bash tools/make.sh stories/<name>` (1080x1920; add `540 2` for a fast test) → `out/<name>.mp4`. It checks the length.

Check every frame: no jumps (one take); what's on screen = what's being said; hands hold their props; nothing floats;
ink lines on the world, never across a character; night is printed blue, not black; the hero reads at phone size.
Fix, re-render the sheet, look again. Tell the user what you caught.
