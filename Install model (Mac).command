#!/bin/bash
# Double-click this file to download the local task-classifier model (about 23 MB).
# It only needs internet and curl (built into macOS). No Node or npm required.
cd "$(dirname "$0")/extension" || exit 1
BASE="https://huggingface.co/Xenova/all-MiniLM-L6-v2/resolve/main"
DIR="models/all-MiniLM-L6-v2"
mkdir -p "$DIR/onnx"
for f in config.json tokenizer.json tokenizer_config.json onnx/model_quantized.onnx; do
  if [ -s "$DIR/$f" ]; then echo "already have $f"; continue; fi
  echo "downloading $f ..."
  curl -fL --retry 3 -o "$DIR/$f" "$BASE/$f" || { echo "FAILED: $f. Check your internet and run again."; read -p "Press Enter to close"; exit 1; }
done
echo
echo "Done. In Chrome open chrome://extensions, click Reload on AI Librarian, open a fresh wizard tab,"
echo "tick 'Also suggest the task with the local model' and press Review."
read -p "Press Enter to close"
