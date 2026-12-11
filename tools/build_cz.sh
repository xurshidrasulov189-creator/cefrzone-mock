#!/bin/bash
# Build the CEFR ZONE Speaking Mock site (repo xurshidrasulov189-creator/cefrzone) from this repo.
# Usage: tools/build_cz.sh SRC_REPO DEST_DIR
# Same code as CEFRprep, with window.SITE='cz', its own localStorage prefix (czm_) and its own Supabase project.
set -e
# RETIRED 2026-12-11: the CEFR ZONE Speaking Mock site (repo xurshidrasulov189-creator/cefrzone) is now its own source.
# CEFRprep no longer carries the teacher panel, groups or the Russian interface, so building from here would break it.
# Edit the cefrzone repo directly. To build anyway (e.g. from an older commit), run with FORCE=1.
[ "$FORCE" = 1 ] || { echo "build_cz.sh is retired: edit the cefrzone repo directly (FORCE=1 to override)"; exit 1; }
SRC=$1; DST=$2
CZ_URL=${CZ_URL:-$(cat "$SRC/tools/cz_cloud.txt" 2>/dev/null | sed -n 1p)}
CZ_KEY=${CZ_KEY:-$(cat "$SRC/tools/cz_cloud.txt" 2>/dev/null | sed -n 2p)}
mkdir -p "$DST"
rm -rf "$DST/speaking"; cp -r "$SRC/speaking" "$DST/"
for d in hub premium reading writing listening articles podcasts grammar brand words; do mkdir -p "$DST/$d"; cp "$SRC"/$d/*.js "$DST/$d/" 2>/dev/null || true; done
touch "$DST/.nojekyll"
python3 - "$SRC" "$DST" "$CZ_URL" "$CZ_KEY" <<'P'
import sys,glob,os,re
src,dst,url,key=sys.argv[1:5]
s=open(src+'/index.html',encoding='utf8').read()
a="window.SITE=window.SITE||'prep';"
assert s.count(a)==1
s=re.sub(r'<!--prep-head-->.*?<!--/prep-head-->\n?','',s,flags=re.S)
s=s.replace(a,"window.SITE='cz';").replace('<title>CEFRprep</title>','<title>CEFR ZONE Speaking Mock</title>',1)
if url and key:
    s,n=re.subn(r"const CLOUD_DEF=\{url:'[^']*',key:'[^']*'\};",f"const CLOUD_DEF={{url:'{url}',key:'{key}'}};",s);assert n==1
s=s.replace("'mls_","'czm_")
open(dst+'/index.html','w',encoding='utf8').write(s)
for f in glob.glob(dst+'/*/*.js'):
    t=open(f,encoding='utf8').read();open(f,'w',encoding='utf8').write(t.replace("'mls_","'czm_"))
print('built', 'cloud=' + (url or 'SHARED (old)'))
P
