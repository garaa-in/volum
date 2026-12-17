"""Run after tests/genesis_browser.py using the test-only trimesh dependency."""
from pathlib import Path
import trimesh,json,pypdfium2
from PIL import Image
from xml.etree import ElementTree
from backend.app.genesis import dxf,interpret
base=Path('.cache/exports')
for ext in ['stl','obj','glb','gltf']:
    mesh=trimesh.load(str(base/('test.'+ext)),force='mesh')
    mesh.merge_vertices(merge_norm=True)
    print(ext,mesh.extents,mesh.is_watertight,len(mesh.faces))
    assert mesh.is_watertight and mesh.is_winding_consistent
    assert max(abs(mesh.extents-(50 if ext in ('stl','obj') else .05)))<.0001
assert len(pypdfium2.PdfDocument(base/'test.pdf'))==1
assert json.loads((base/'test.json').read_text())['parts'][0]['w']==.05
Image.open(base/'test.png').verify()
assert ElementTree.parse(base/'test.svg').getroot().tag.endswith('svg')
assert interpret(*dxf((base/'test.dxf').read_bytes()))['parts']
print('Sheet formats readable')