import sys;sys.path.insert(0,'/tmp/pg')
from ui1 import *
lid=open('/tmp/pg/lid').read()
with sync_playwright() as p:
    b=br(p);c,pg=ctx(b,1)
    pg.on('response',lambda r:print(r.status,r.url[-90:]) if '8772' in r.url or 'sleeper' in r.url or r.status>=400 else None)
    pg.on('console',lambda m:print('C',m.text[:200]))
    pg.goto(f'http://localhost:8771/beta/?liga={lid}');pg.wait_for_timeout(9000)
    print(pg.errs);print(pg.inner_text('body')[:1500]);pg.screenshot(path='/tmp/pg/b1.png')
