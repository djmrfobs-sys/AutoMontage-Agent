#!/usr/bin/env bash
set -euo pipefail

project_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

if [[ ! -x "$project_dir/.venv/bin/python" ]]; then
  echo "Нет .venv. Создайте окружение Python и установите requirements.txt." >&2
  exit 1
fi

export PATH="$project_dir/.venv/bin:$PATH"
full_ffmpeg=/opt/homebrew/opt/ffmpeg-full/bin
if [[ -z "${AUTOMONTAGE_FFMPEG_DIR:-}" && -x "$full_ffmpeg/ffmpeg" ]]; then
  export AUTOMONTAGE_FFMPEG_DIR="$full_ffmpeg"
fi
exec node "$project_dir/scripts/cli.js" "$@"
