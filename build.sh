#!/bin/sh
# Puts each extension together: the shared code plus the files only that browser needs.
# Run it after changing anything in shared, firefox-extension or chromium-extension, then reload the extension.
# The Windows version is build.cmd.
set -e
cd "$(dirname "$0")"
for browser in firefox-extension chromium-extension; do
  rm -rf "build/$browser"
  mkdir -p "build/$browser"
  cp shared/* "$browser"/* "build/$browser/"
done
echo "Built build/firefox-extension and build/chromium-extension"
