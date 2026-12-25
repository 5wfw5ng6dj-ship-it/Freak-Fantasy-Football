import sys;sys.path.insert(0,'/tmp/pg')
from ui1 import *
lid=open('/tmp/pg/lid2').read();l1=open('/tmp/pg/lid').read();n=[0]
with sync_playwright() as p:
    b=br(p)
    def S(t,q):
        n[0]+=1;q.wait_for_timeout(700);q.screenshot(path=f'/tmp/pg/u{n[0]:02d}.png');print(n[0],t,q.errs,flush=True)
    c,pg=ctx(b,3,dark=True,path='app');pg.set_default_timeout(40000)
    pg.goto(f'http://localhost:8771/app/?liga={lid}');pg.wait_for_selector('.card.mu');pg.wait_for_timeout(1500)
    pg.locator('#uxnav button').click();pg.locator('#uxmore a[href="#spieler"]').click();pg.wait_for_selector('#pdb .ow-r');pg.locator('#pdb [data-v=mine]').click();S('db eigene liga dunkel',pg)
    pg.locator('#pdb .ow-r').first.click();pg.wait_for_selector('.nxg .g');S('profil dunkel',pg)
    pg.evaluate("window.fflOwnOpen('markt')");pg.wait_for_selector('#own .ow-r');pg.wait_for_timeout(1500);pg.locator('#ow-ml [data-a=pl]').first.click();pg.wait_for_selector('.ow-s .nxg .g');S('markt blatt',pg)
    c2,q=ctx(b,1);q.goto(f'http://localhost:8771/app/?liga={l1}&ansicht=draft');q.wait_for_selector('.ow-in .k',timeout=40000);q.locator('#ow-dp .ow-in').first.click();q.wait_for_selector('.ow-s .nxg .g');S('draft blatt',q)
    c3=b.new_context(viewport={'width':1280,'height':850},locale='en-US',service_workers='block');d=c3.new_page();d.errs=[];d.on('pageerror',lambda e:d.errs.append(str(e)[:200]))
    d.goto('http://localhost:8771/app/?liga=1389959398931070976#spieler');d.wait_for_selector('#pdb .ow-r',timeout=60000);d.screenshot(path='/tmp/pg/ud1.png');d.locator('#pdb .ow-r').nth(2).click();d.wait_for_selector('.nxg .g');d.wait_for_timeout(500);d.screenshot(path='/tmp/pg/ud2.png');print('desktop',d.errs);d.reload();d.wait_for_selector('.nxg .g',timeout=60000);print('reload bleibt im Profil')
