import pytest,psutil,time
from backend.app.ai.vision import MODEL,analyze
from tests.plans import plan

@pytest.mark.skipif(not MODEL.exists(),reason='Run python scripts/convert.py')
def test_cpu():
    for kind,n in [('rect',4),('L',6),('rooms',5),('dimension',4),('blank',0)]:
        start=time.perf_counter()
        im,r=analyze(plan(kind),lambda s:None)
        mem=psutil.Process().memory_info()
        print(kind,round(time.perf_counter()-start,2),'seconds, peak MiB',round(getattr(mem,'peak_wset',mem.rss)/1048576))
        assert len(r['walls'])==n
        if n:assert 'U-Net' in r['engine']
        if kind=='rooms':
            assert {o['k'] for w in r['walls'] for o in w['o']}=={'d','w'}
        if kind=='dimension':
            assert {'6.00 m','KITCHEN'}<={t['text'] for t in r['text']}
        if not n: assert r['warnings']
