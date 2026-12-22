import sys,subprocess,re;sys.path.insert(0,'/tmp/pg')
from ui1 import *
n=[0]
with sync_playwright() as p:
    b=br(p);c,pg=ctx(b,3);pg.set_default_timeout(60000)
    def S(t,q=None):
        q=q or pg;n[0]+=1;q.wait_for_timeout(500);q.screenshot(path=f'/tmp/pg/g{n[0]:02d}.png');print(n[0],t,q.errs,q.locator('.ow-s .ow-e').all_inner_texts())
    pg.goto('http://localhost:8771/beta/');pg.locator('[data-c=imp]').click();pg.fill('#im-i','1389959398931070976');pg.locator('.ow-s [data-ok]').click();pg.wait_for_selector('#im-s');S('import');pg.select_option('#im-s',index=3);pg.locator('.ow-s [data-ok]').click();pg.wait_for_timeout(1800);S('fortschritt')
    pg.wait_for_url('**liga=99*');lid=re.search(r'99\d{12}',pg.url)[0];open('/tmp/pg/lid2','w').write(lid);print(lid)
    pg.wait_for_selector('.card.mu',timeout=90000);S('spieltag')
    pg.evaluate("window.fflOwnOpen()");pg.wait_for_selector('#own .tabs');S('kader');
    print('nav',pg.locator('#uxnav').inner_text())
