#!/bin/sh
# Builds dist/vocabmon-<version>.zip for a GitHub release: only what the extension needs at run time.
set -eu
cd "$(dirname "$0")/.."
version=$(node -p "JSON.parse(fs.readFileSync('extension/manifest.json')).version")
[ "$version" = "$(node -p "JSON.parse(fs.readFileSync('package.json')).version")" ] || { echo "manifest.json and package.json versions differ" >&2; exit 1; }
[ -z "$(git status --porcelain)" ] || { echo "Uncommitted changes: commit first, so the zip matches a commit" >&2; exit 1; }
zip_file="$PWD/dist/vocabmon-$version.zip"
mkdir -p dist
rm -f "$zip_file"
zip -qr -X -j "$zip_file" LICENSE
cd extension && zip -qr -X "$zip_file" . -x '*.DS_Store'
echo "$zip_file"
