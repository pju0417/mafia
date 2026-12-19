#!/usr/bin/env bash
# Tripo 원본 GLB를 모두 다듬어서 게임용 폴더에 저장한다.
#   사용: tools/blender/clean_all.sh [원본폴더] [출력폴더] [추가 옵션...]
#   기본: game/assets/models_raw → game/assets/models
#   BLENDER 환경변수로 blender 실행 파일을 바꿀 수 있음 (기본: blender)
#   예) BLENDER="/Applications/Blender.app/Contents/MacOS/Blender" tools/blender/clean_all.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
SRC="${1:-game/assets/models_raw}"
DST="${2:-game/assets/models}"
shift $(( $# > 2 ? 2 : $# )) || true
BLENDER="${BLENDER:-blender}"
mkdir -p "$DST"
for f in "$SRC"/*.glb; do
  name="$(basename "$f")"
  extra=()
  # 광장 뇌 조형물은 크기가 커서 면을 조금 더 줌
  [[ "$name" == plaza_* ]] && extra=(--faces 40000)
  echo "=== $name"
  "$BLENDER" -b --factory-startup -P tools/blender/clean_tripo.py -- "$f" "$DST/$name" "${extra[@]}" "$@"
done
