#!/bin/sh
# Builds dist/site: the practice website, with the dictionaries, code and looks that it shares with the extension.
set -eu
cd "$(dirname "$0")/.."
mkdir -p dist/site
# Leaves dist/site/.vercel, the link to the project.
rm -rf dist/site/*
cp -R site/* extension/lib extension/data extension/library.css extension/icons dist/site/
mkdir dist/site/styles
cp -R extension/styles/simple dist/site/styles/
