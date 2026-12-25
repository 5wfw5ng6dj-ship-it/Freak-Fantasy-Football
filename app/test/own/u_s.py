import sys;sys.path.insert(0,'/tmp/pg')
from ui1 import *
n=[0]
with sync_playwright() as p:
    b=br(p)
    c=b.new_context(viewport={'width':390,'height':844},locale='de-DE',timezone_id='Europe/Berlin',service_workers='block',has_touch=True);pg=c.new_page();pg.errs=[];pg.on('pageerror',lambda e:pg.errs.append(str(e)[:300]));pg.set_default_timeout(20000)
    pg.route('**/scoreboard?seasontype=2&week=16*',lambda r:r.fulfill(path='/tmp/e16.json',headers={'access-control-allow-origin':'*','content-type':'application/json'}))
    def S(t,q=pg):
        n[0]+=1;q.wait_for_timeout(700);q.screenshot(path=f'/tmp/pg/s{n[0]:02d}.png');print(n[0],t,q.errs,q.evaluate('document.documentElement.scrollWidth'),flush=True)
    pg.goto('http://localhost:8771/app/?liga=1389959398931070976');pg.wait_for_selector('.card.mu',timeout=60000);pg.wait_for_timeout(2500)
    pg.locator('#uxnav button').click();pg.locator('#uxmore a[href="#spieler"]').click();pg.wait_for_selector('#pdb .ow-r');S('db')
    pg.locator('#pdb [data-pg=WR]').click();pg.wait_for_timeout(300);pg.select_option('#pdb [data-ps]','ReYd');S('WR nach ReYd');print(pg.locator('#pdb .ow-r').first.inner_text())
    pg.locator('#pdb [data-seg=pper] [data-v=pg]').click();pg.locator('#pdb [data-seg=pown] [data-v=free]').click();S('je spiel frei')
    pg.locator('[data-pd=more]').scroll_into_view_if_needed();y=pg.evaluate('scrollY');pg.locator('#pdb .ow-r').nth(36).click();pg.wait_for_selector('.nxg .g',timeout=20000);S('profil free agent');print(pg.locator('.nxg').inner_text())
    pg.go_back();pg.wait_for_selector('#pdb .ow-r');pg.wait_for_timeout(500);print('scroll',y,pg.evaluate('scrollY'),pg.evaluate("document.querySelector('#pdb [data-ps]').value"))
    pg.evaluate('scrollTo(0,0)');pg.locator('[data-pd=reset]').click();pg.fill('#pdb [data-pq]','jamarr');S('suche');pg.locator('#pdb .ow-r').first.click();pg.wait_for_selector('.nxg .g');S('chase');print(pg.locator('.nxg').inner_text());pg.locator('#ux3fab .b').click();pg.wait_for_selector('#pdb .ow-r');print('zurueck ok')
    for q in ['myles garrett','brandon aubrey','josh allen','jordan love','jalen hurts']:
        pg.fill('#pdb [data-pq]',q);pg.wait_for_timeout(300);pg.locator('#pdb .ow-r').first.click();pg.wait_for_selector('.nxg .g');print(q,pg.locator('.nxg').inner_text().replace('\n',' | '));pg.go_back();pg.wait_for_selector('#pdb .ow-r')
    pg.select_option('#pdb [data-py]','2024');pg.locator('[data-pd=reset]').click();S('2024')
