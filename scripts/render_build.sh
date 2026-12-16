#!/usr/bin/env bash
set -euo pipefail
python -m pip install --upgrade pip
# RapidOCR declares opencv-python. Install its runtime dependencies with the
# headless OpenCV wheel instead on Linux, with no second conflicting cv2.
sed -e '/^rapidocr-onnxruntime==/d' -e 's/^opencv-python==/opencv-python-headless==/' requirements.txt > /tmp/volum-linux.txt
python -m pip install --no-cache-dir -r /tmp/volum-linux.txt -r model-requirements.txt
python -m pip install --no-cache-dir --no-deps rapidocr-onnxruntime==1.4.4
python scripts/convert.py
python -c 'from backend.app.ai.vision import segment; import numpy as np; assert segment(np.full((160,200,3),255,np.uint8)).shape==(160,200)'
