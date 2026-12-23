#!/bin/sh
# Rebuilds the game's own models (scripts/models/build.py) into public/models.
# Usage: scripts/models/build.sh [door|chair|table|boombox|tv-dial|tv-button|mall-door ...]
# Needs Blender 5 (set BLENDER if it isn't in /Applications).
set -e
cd "$(dirname "$0")/../.."
BLENDER=${BLENDER:-/Applications/Blender.app/Contents/MacOS/Blender}
[ $# -gt 0 ] || set -- door chair table boombox tv-dial tv-button mall-door
TMP=$(mktemp -d)
"$BLENDER" -b --factory-startup --python-exit-code 1 -P scripts/models/build.py -- "$TMP" "$@"
mkdir -p public/models/furniture
for m in "$@"; do
  npx -y @gltf-transform/cli@4.5.1 optimize "$TMP/$m.glb" "public/models/furniture/$m.glb" \
    --compress meshopt --texture-compress webp --texture-size 2048 --simplify false --palette false --instance false --join false --prune-attributes false
done
rm -r "$TMP"
