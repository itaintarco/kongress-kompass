#!/bin/sh
# Legt den Ordner build/ mit genau den Dateien an, die auf den Webserver gehören.
# Aufruf: ./build.sh – danach den Inhalt von build/ hochladen.
set -eu
cd "$(dirname "$0")"

FILES="index.html app.js group.js sw.js manifest.webmanifest icon.svg data/schedule.js data/venue.js data/categories.js data/event-info.js data/demo.js"

# Alle Versionsnummern in index.html müssen gleich sein, sonst bleiben alte Dateien im Cache
V=$(sed -n "s/.*APP_VERSION = '\([0-9]*\)'.*/\1/p" index.html)
[ -n "$V" ] || { echo "Fehler: APP_VERSION nicht in index.html gefunden." >&2; exit 1; }
for f in data/schedule.js data/venue.js data/categories.js data/event-info.js app.js group.js; do
  grep -q "src=\"$f?v=$V\"" index.html || { echo "Fehler: $f hat in index.html nicht ?v=$V." >&2; exit 1; }
done
for f in $FILES; do
  [ -f "$f" ] || { echo "Fehler: $f fehlt." >&2; exit 1; }
done

rm -rf build
mkdir -p build/data
for f in $FILES; do cp "$f" "build/$f"; done
echo "Version $V liegt in build/ – den Inhalt des Ordners hochladen."
