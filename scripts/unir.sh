#!/usr/bin/env bash
# Une los trozos de video (en orden) y añade la pista de audio si existe.
# Uso: scripts/unir.sh <carpeta_con_chunk-*.mp4> <audio.aac|""> <salida.mp4>
set -euo pipefail
DIR="$1"; AUDIO="${2:-}"; OUT="$3"
# Usa el ffmpeg del sistema o, si no hay (p. ej. runners de GitHub), el que incluye Remotion.
if command -v ffmpeg >/dev/null 2>&1 && [ -z "${FORZAR_FFMPEG_REMOTION:-}" ]; then
  FF=(ffmpeg); FP=(ffprobe)
else
  FF=(npx remotion ffmpeg); FP=(npx remotion ffprobe)
fi
LIST="$(mktemp)"
for f in $(ls "$DIR"/chunk-*.mp4 | sort -V); do echo "file '$(realpath "$f")'" >> "$LIST"; done
cat "$LIST"
"${FF[@]}" -y -loglevel error -f concat -safe 0 -i "$LIST" -c copy "$DIR/solo-video.mp4"
if [ -n "$AUDIO" ] && [ -s "$AUDIO" ]; then
  "${FF[@]}" -y -loglevel error -i "$DIR/solo-video.mp4" -i "$AUDIO" -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -movflags +faststart "$OUT"
else
  "${FF[@]}" -y -loglevel error -i "$DIR/solo-video.mp4" -c copy -movflags +faststart "$OUT"
fi
"${FP[@]}" -v error -show_entries stream=codec_type,codec_name,width,height,r_frame_rate,nb_frames -show_entries format=duration -of default=nw=1 "$OUT"
