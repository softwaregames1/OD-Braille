#!/usr/bin/env bash
# Build liblouis as a WebAssembly module for OD Braille.
#
#   scripts/build-liblouis.sh            # needs emsdk active (emcc on PATH)
#
# Writes vendor/liblouis/liblouis.mjs: liblouis compiled with Emscripten, the
# WebAssembly inlined (SINGLE_FILE), and only the tables the add-on uses embedded
# under /tables. The output is committed so that building OpenDraft with this
# add-on needs no Emscripten. Re-run this script to rebuild it, for example with
# a modified liblouis (LIBLOUIS_SRC=path) as the LGPL allows.
set -euo pipefail

LIBLOUIS_VERSION="${LIBLOUIS_VERSION:-v3.40.0}"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
OUT="$ROOT/vendor/liblouis"
WORK="${TMPDIR:-/tmp}/od-braille-liblouis"

# Every table reached from the two the add-on loads (their `include` lines).
TABLES=(
  en-ueb-g1.ctb en-ueb-g2.ctb en-ueb-chardefs.uti en-ueb-math.ctb
  braille-patterns.cti latinLetterDef6Dots.uti latinUppercaseComp6.uti spaces.uti
  en-us-brf.dis text_nabcc.dis
)

command -v emcc >/dev/null || { echo "emcc not found: install and activate emsdk first (https://emscripten.org)"; exit 1; }

if [ -n "${LIBLOUIS_SRC:-}" ]; then
  SRC="$(cd "$LIBLOUIS_SRC" && pwd)"
else
  SRC="$WORK/src"
  rm -rf "$WORK" && mkdir -p "$WORK"
  git clone --quiet --depth 1 --branch "$LIBLOUIS_VERSION" https://github.com/liblouis/liblouis.git "$SRC"
fi

cd "$SRC"
[ -f configure ] || ./autogen.sh
# liblouis keeps large buffers on the stack while compiling tables: the 64 KB
# Emscripten default overflows into static data, so the stack is raised below.
# UCS-4 widechars: one 32-bit unit per character, so JavaScript passes code points as they are.
emconfigure ./configure --quiet --disable-shared --enable-ucs4 --without-yaml
emmake make --quiet -C gnulib
emmake make --quiet -C liblouis

mkdir -p "$WORK/tables"
for t in "${TABLES[@]}"; do cp "tables/$t" "$WORK/tables/"; done

mkdir -p "$OUT"
emcc liblouis/.libs/liblouis.a \
  -O2 \
  -sMODULARIZE=1 -sEXPORT_NAME=createLiblouis \
  -sSINGLE_FILE=1 -sENVIRONMENT=web,worker \
  -sALLOW_MEMORY_GROWTH=1 -sSTACK_SIZE=4MB -sSTACK_OVERFLOW_CHECK=1 \
  -sEXPORTED_FUNCTIONS=_lou_translateString,_lou_version,_lou_free,_malloc,_free \
  -sEXPORTED_RUNTIME_METHODS=ccall,cwrap,UTF8ToString,HEAPU8,HEAPU16,HEAPU32,HEAP32 \
  --embed-file "$WORK/tables@/tables" \
  -o "$OUT/liblouis.mjs"

cp COPYING.LESSER "$OUT/COPYING.LESSER"
VERSION_TEXT="liblouis ${LIBLOUIS_VERSION} (https://github.com/liblouis/liblouis), built with $(emcc --version | head -1)"
printf '%s\nTables: %s\n' "$VERSION_TEXT" "${TABLES[*]}" > "$OUT/VERSION"
echo "Wrote $OUT/liblouis.mjs ($(wc -c < "$OUT/liblouis.mjs") bytes)"
