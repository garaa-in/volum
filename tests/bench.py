from backend.app.ai.vision import analyze
from tests.plans import plan
import psutil,time
for k in ('rect','rooms','L','dimension','blank'):
    t=time.perf_counter()
    im,r=analyze(plan(k),lambda s:None)
    print(k,r['engine'],round(time.perf_counter()-t,2),round(psutil.Process().memory_info().rss/1048576),r['walls'][:8],r['text'][:4],r['warnings'][1:],flush=True)
