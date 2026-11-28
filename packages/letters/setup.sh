#!/bin/sh
# A Python venv (numpy for the pen; onnxruntime and tokenizers for the reader),
# the PenGPT handwriting weights (6 MB, Apache-2.0) and the TrOCR small
# handwriting reader (65 MB, MIT).
set -e
cd "$(dirname "$0")"
PY=${PYTHON:-python3}
[ -d .venv ] || "$PY" -m venv .venv
.venv/bin/pip install -q -r requirements.txt
mkdir -p .cache
[ -f .cache/hand.npz ] || curl -fL -o .cache/hand.npz https://github.com/greydanus/pengpt/releases/download/models-2026-11-16/hand.npz
.venv/bin/python -c "from letters.read import fetch; fetch('small')"
echo "ready: pnpm --filter @imbustai/letters voss"
