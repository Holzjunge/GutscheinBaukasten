#!/usr/bin/env bash
# Löst die Grafiken aus der Vorlage heraus: assets/innen-header.jpg, assets/aussen.jpg
set -euo pipefail
cd "$(dirname "$0")/.."
T=$(mktemp -d)
pdfimages -png -f 1 -l 2 reference/vorlage-alpakaspaziergang.pdf "$T/img"
python3 -I - "$T" <<'PY'
import sys
from PIL import Image
t = sys.argv[1]
Image.open(f"{t}/img-001.png").convert("RGB").save("assets/innen-header.jpg", quality=92)
Image.open(f"{t}/img-002.png").convert("RGB").save("assets/aussen.jpg", quality=92)
PY
rm -rf "$T"
