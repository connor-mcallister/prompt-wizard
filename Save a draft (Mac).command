#!/bin/bash
cd -- "$(dirname -- "$0")" || exit 1
if ! command -v node >/dev/null 2>&1; then
  echo "Install Node.js 20 or newer to use this development helper."
  echo "The extension itself does not need Node.js."
  read -r -p "Press Return to close. " reply
  exit 1
fi
node tools/save_snapshot.mjs
result=$?
read -r -p "Press Return to close. " reply
exit "$result"
