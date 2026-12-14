#!/usr/bin/env bash
# CEFRprep: move every site URL from the GitHub Pages address to the new domain (2026-12-15).
#   bash tools/switch_domain.sh cefrprep.uz            -> DRY RUN: shows what would change, changes nothing
#   bash tools/switch_domain.sh cefrprep.uz --apply    -> writes the changes (then review: git diff)
# Only https://xurshidrasulov189-creator.github.io/cefrzone-mock... is replaced. The link to the separate
# CEFR ZONE product (github.io/cefrzone/) is NOT touched. Does not create a CNAME file (GitHub Pages
# Settings -> Custom domain does that). Database and bot URLs are changed by hand: see
# /mnt/project-files/cefrprep-simplify/Domen_ulash_yoriqnoma.md
set -euo pipefail

DOMAIN="${1:-}"; MODE="${2:-}"
if ! [[ "$DOMAIN" =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$ ]]; then
  echo "Ishlatish: bash tools/switch_domain.sh cefrprep.uz [--apply]" >&2; exit 2
fi
if [[ -n "$MODE" && "$MODE" != "--apply" ]]; then echo "Notoʻgʻri parametr: $MODE (faqat --apply)" >&2; exit 2; fi

ROOT="$(cd "$(dirname "$0")/.." && pwd)"; cd "$ROOT"
OLD='https://xurshidrasulov189-creator.github.io/cefrzone-mock'
NEW="https://$DOMAIN"
OLD_RE='https://xurshidrasulov189-creator\.github\.io/cefrzone-mock'

# text files tracked by git that contain the old address (the .claude/ notes and this script are left alone)
mapfile -t FILES < <(git grep -l -I -F "$OLD" -- . ':!.claude' ':!CLAUDE.md' ':!tools/switch_domain.sh' || true)
if [[ ${#FILES[@]} -eq 0 ]]; then echo "Eski manzil topilmadi: hammasi allaqachon almashtirilgan."; exit 0; fi

total=0
for f in "${FILES[@]}"; do
  n=$(grep -o -F "$OLD" "$f" | wc -l); total=$((total + n))
  printf '%4d  %s\n' "$n" "$f"
done
echo "Jami: $total ta manzil, ${#FILES[@]} ta fayl.  $OLD  ->  $NEW"

if [[ "$MODE" != "--apply" ]]; then
  echo; echo "Namuna (birinchi 12 ta qator, oʻzgarish keyin qanday boʻladi):"
  git grep -h -I -F "$OLD" -- "${FILES[@]}" | head -12 | sed -E "s#$OLD_RE#$NEW#g" | cut -c1-160
  echo; echo "Bu SINOV edi, hech narsa oʻzgarmadi. Yozish uchun: bash tools/switch_domain.sh $DOMAIN --apply"
  exit 0
fi

for f in "${FILES[@]}"; do sed -i -E "s#$OLD_RE#$NEW#g" "$f"; done
left=$(git grep -l -I -F "$OLD" -- . ':!.claude' ':!CLAUDE.md' ':!tools/switch_domain.sh' | wc -l || true)
echo "Tayyor. Qolgan eski manzilli fayllar: $left. Tekshiring: git diff --stat"
