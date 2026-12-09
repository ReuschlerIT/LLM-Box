#!/usr/bin/env bash
# Linux-Pakete bauen: AppImage, .deb und .tar.gz im Ordner dist/
set -e
cd "$(dirname "$(readlink -f "$0")")"
command -v node >/dev/null 2>&1 || { echo "Node.js fehlt."; exit 1; }
[ -n "$1" ] && npm version "$1" --no-git-tag-version --allow-same-version
npm install
# V92: Engine (llama.cpp, Linux-Build) mitliefern. Offline wird ohne gebaut: Die App laedt sie dann selbst.
npm run fetch-engine || echo "Hinweis: Engine nicht geladen. Die App laedt sie beim ersten Start von „Modelle“ selbst."
npm run dist:linux
echo; echo "Fertig. Pakete in dist/:"; ls -1 dist | grep -Ei 'AppImage|deb|tar.gz' || true
