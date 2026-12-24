#!/usr/bin/env bash
# Installs the checked copies of the 8 outside video skills into ~/.claude/skills (cloud containers start empty).
# usage: bash .claude/skills/video-tashqi/ornat.sh [skill-folder ...]     no names = all but figma (its name hides our own Figma skill)
set -euo pipefail
TGZ=/mnt/project-files/reels/tashqi-skillar/tashqi-skillar.tgz
SHA=38378a071003a0ef00ba6aef0fd0d683417defc8b4d6522dd114e0c3e4ddcd95
DEST="${CLAUDE_CONFIG_DIR:-$HOME/.claude}/skills"; SRC="$HOME/.claude/tashqi"

node -e 'process.exit(+process.versions.node.split(".")[0]>=18?0:1)' || { echo "Node.js 18+ kerak"; exit 1; }
for c in ffmpeg ffprobe python3; do command -v "$c" >/dev/null || { echo "$c topilmadi"; exit 1; }; done
[ -f "$TGZ" ] || { echo "$TGZ yoʻq (loyiha papkasi ulanmagan)"; exit 1; }
echo "$SHA  $TGZ" | sha256sum -c --quiet - || { echo "Arxiv oʻzgargan, oʻrnatilmadi"; exit 1; }

T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
tar xzf "$TGZ" -C "$T"
mkdir -p "$DEST" "$SRC"
if [ $# -eq 0 ]; then set -- $(ls "$T/skills" | grep -vx figma) claude-motion; fi
for n in "$@"; do
  if [ "$n" = claude-motion ]; then
    [ -d "$SRC/claude-motion" ] || cp -r "$T/src/claude-motion" "$SRC/"
    for s in "$SRC"/claude-motion/.claude/skills/*/; do ln -sfn "$s" "$DEST/$(basename "$s")"; done
  elif [ -d "$T/skills/$n" ]; then
    [ -e "$DEST/$n" ] || cp -r "$T/skills/$n" "$DEST/"
  else echo "Bunday skill yoʻq: $n"; exit 1; fi
  echo "tayyor: $n"
done
