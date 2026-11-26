#!/bin/bash
# Run with:  bash "<path to this file>"
# Downloads the optional offline writing model (Qwen2.5-0.5B-Instruct, about 0.5 GB). Needs internet + curl.
cd "$(dirname "$0")/extension" || exit 1
BASE="https://huggingface.co/onnx-community/Qwen2.5-0.5B-Instruct/resolve/main"
DIR="models/Qwen2.5-0.5B-Instruct"
mkdir -p "$DIR/onnx"
for f in config.json generation_config.json tokenizer.json tokenizer_config.json onnx/model_quantized.onnx; do
  if [ -s "$DIR/$f" ]; then echo "already have $f"; continue; fi
  echo "downloading $f ..."
  curl -fL --retry 3 -o "$DIR/$f" "$BASE/$f" || { echo "FAILED: $f. Check your internet and run again."; read -p "Press Enter to close"; exit 1; }
done
echo
echo "Done. In chrome://extensions click Reload on AI Librarian, open a fresh wizard tab, press Review,"
echo "build the preview, then open 'Suggest better wording'."
read -p "Press Enter to close"
