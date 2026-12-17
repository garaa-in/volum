from pathlib import Path
import json,sys
sys.path.insert(0,str(Path.cwd()))
from backend.app.worker import decode
from backend.app.ai.vision import analyze
from backend.app.geometry import generate,Plan
directory=Path('frontend/sheets')
for item in json.loads((directory/'index.json').read_text()):
 for ext in (sys.argv[1:] or ['pdf','png']):
  name=item['id']+'.'+ext
  im,out=analyze(decode((directory/name).read_bytes()),lambda *args:None)
  walls=out['walls']
  coords=[p[0] for w in walls for p in (w['a'],w['b'])]
  try:
   model=generate(Plan(walls=walls,scale=(max(coords)-min(coords))/item['width'],confirmed=True))
   print(name,len(model['rooms']),item['rooms'],len(walls),*[sum(o['k']==k for w in walls for o in w['o']) for k in 'dw'],len(out['text']),out['engine'],flush=True)
  except Exception as e: print(name,str(e)[:100],flush=True)
