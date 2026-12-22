import sys;sys.path.insert(0,'/tmp/pg')
from ui1 import *
with sync_playwright() as p:
    b=br(p);c,pg=ctx(b,1)
    pg.goto('http://localhost:8771/beta/');pg.wait_for_timeout(3000);pg.screenshot(path='/tmp/pg/a1.png')
    pg.locator('[data-c=own]').click();pg.wait_for_timeout(2500);pg.screenshot(path='/tmp/pg/a2.png')
    print(pg.errs, pg.locator('.ow-s').count())
    if pg.locator('.ow-s').count()==0:
        print(pg.inner_text('body')[:600]);sys.exit()
    pg.locator('.ow-s [data-ok]').click();pg.wait_for_timeout(300);print('Fehler:',pg.inner_text('.ow-e'))
    pg.fill('#nl-n','Testliga Hannover');pg.fill('#nl-t','Corvs');pg.locator('.ow-s [data-ok]').click();pg.wait_for_timeout(6000)
    print(pg.url,pg.errs);pg.screenshot(path='/tmp/pg/a3.png')
    print(pg.inner_text('body')[:900]);open('/tmp/pg/lid','w').write(pg.url.split('liga=')[1].split('&')[0].split('#')[0])
