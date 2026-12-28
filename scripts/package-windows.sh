#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
VERSION="$(node -p "require('$ROOT/package.json').version")"
DATE_TAG="${DATE_TAG:-$(date +%Y%m%d)}"
OUTPUT_DIR="${OUTPUT_DIR:-$ROOT/outputs}"
PACKAGE_NAME="人生重启OS-Windows服务器部署包-含API-v${VERSION}-${DATE_TAG}"
STAGE="$(mktemp -d)/restart-os"

cleanup() {
  rm -rf "$(dirname "$STAGE")"
}
trap cleanup EXIT

mkdir -p "$STAGE" "$OUTPUT_DIR"

rsync -a "$ROOT/" "$STAGE/" \
  --exclude '.git/' \
  --exclude '.DS_Store' \
  --exclude '.env*' \
  --exclude '.dev.vars' \
  --exclude 'dist/server/.dev.vars' \
  --exclude '.next/' \
  --exclude '.vinext/' \
  --exclude '.wrangler/' \
  --exclude 'node_modules/' \
  --exclude 'outputs/' \
  --exclude 'work/' \
  --exclude 'data/' \
  --exclude '*.tsbuildinfo'

cp "$ROOT/.env.example" "$STAGE/.env.example"
if [[ ! -f "$ROOT/.env.local" ]]; then
  echo "缺少 $ROOT/.env.local，拒绝生成标注为含 API 的部署包。" >&2
  exit 1
fi
cp "$ROOT/.env.local" "$STAGE/.env.local"

for script in "$STAGE"/*.bat; do
  perl -pi -e 's/\r?\n/\r\n/g' "$script"
done

ZIP_PATH="$OUTPUT_DIR/$PACKAGE_NAME.zip"
node "$ROOT/scripts/create-windows-zip.mjs" "$STAGE" "$ZIP_PATH"
chmod 600 "$ZIP_PATH"

echo "$ZIP_PATH"
