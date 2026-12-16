"""Download only the pinned, checksum-verified public model. No remote code."""
from pathlib import Path
import hashlib
import urllib.request

BASE = Path(__file__).resolve().parents[1] / 'weights'
BASE.mkdir(exist_ok=True)
revision = '68843a3ab7b12aa03b23c36f955a0d8099b4e2ee'
digest = 'd7f6a0fd06e2931aecfc8c4849192c5e153701578026efc78d9a6246731a8d6c'
weights = BASE / 'best.safetensors'
if not weights.exists():
    url = f'https://huggingface.co/Yytsi/floorplan-to-3d-walls/resolve/{revision}/best.safetensors'
    with urllib.request.urlopen(url,timeout=90) as r:
        data = r.read(97851169)
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError("Incorrect model checksum")
    weights.write_bytes(data)
if hashlib.sha256(weights.read_bytes()).hexdigest() != digest:
    raise ValueError("Weight file does not match pinned SHA-256")
print('Verified Yytsi floorplan-to-3d-walls')
