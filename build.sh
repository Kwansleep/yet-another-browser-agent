#!/bin/sh
# Puts each extension together: the shared code plus the files only that browser needs.
# Run it after changing anything in src, then reload the extension. The Windows version is build.cmd.
set -e
cd "$(dirname "$0")"
for browser in firefox chromium; do
  rm -rf "$browser-extension"
  mkdir "$browser-extension"
  cp src/shared/* "src/$browser"/* "$browser-extension/"
done
echo "Built firefox-extension and chromium-extension"
