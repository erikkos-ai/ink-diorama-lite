#!/bin/bash
# make.sh STORY_DIR [WIDTH] [WORKERS]  ->  out/<story>.mp4   (run from anywhere)
#   bash tools/make.sh examples/lighthouse          # 1080x1920, 3 workers
#   bash tools/make.sh examples/lighthouse 540 2    # quick test at 540x960
# voice (if missing) -> picture (frame-exact) -> sound made in code -> mux, length-checked
set -e
cd "$(dirname "$0")/.."
D=${1:?story dir}; W=${2:-1080}; WK=${3:-3}; H=$((W * 16 / 9)); N=$(basename "$D")
START=$(date +%s); mkdir -p out
[ -f "$D/narration.wav" ] || uv run -q --with edge-tts python tools/voice.py "$D/script.json"
node tools/render.mjs "$D/index.html" "out/$N.silent.mp4" --w=$W --h=$H --workers=$WK
uv run -q --with numpy --with scipy python tools/audio.py "$D/sound.json" "out/${N}_mix.wav"
ffmpeg -y -loglevel error -i "out/$N.silent.mp4" -i "out/${N}_mix.wav" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest -movflags +faststart "out/$N.mp4"
GOT=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "out/$N.mp4")
WANT=$(python3 -c "import json;print(json.load(open('$D/sound.json'))['duration'])")
python3 -c "import sys; g,w=$GOT,$WANT; sys.exit(f'ERROR: film is {g:.1f}s, story is {w:.1f}s') if abs(g-w)>0.5 else print(f'length ok: {g:.1f}s')"
echo "done -> out/$N.mp4 in $(( $(date +%s) - START )) s"
