import sys;sys.path.insert(0,'/tmp/pg')
from ui1 import *
lid=open('/tmp/pg/lid').read()
with sync_playwright() as p:
    b=br(p);c,pg=ctx(b,1)
    pg.on('console',lambda m:print('C',m.text[:200]))
    pg.goto(f'http://localhost:8771/beta/?liga={lid}');pg.wait_for_selector('#own .tabs',timeout=30000)
    pg.on('response',lambda r:print(r.status,r.url[-80:], (r.request.post_data or '')[:100]) if '8772' in r.url or r.status>=400 else None);pg.on('requestfailed',lambda r:print('FAIL',r.url[-80:],r.failure))
    pg.reload();pg.wait_for_timeout(8000);print(pg.errs,pg.url,pg.inner_text('html')[:300]);pg.screenshot(path='/tmp/pg/d.png')
