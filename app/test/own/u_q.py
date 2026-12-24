import sys,subprocess;sys.path.insert(0,'/tmp/pg')
from ui1 import *
lid=open('/tmp/pg/lid').read();l2=open('/tmp/pg/lid2').read();n=[0]
with sync_playwright() as p:
    b=br(p)
    def S(t,q):
        n[0]+=1;q.wait_for_timeout(500);q.screenshot(path=f'/tmp/pg/q{n[0]:02d}.png');print(n[0],t,q.errs,flush=True)
    c,pg=ctx(b,1,w=360,h=740,dark=True);pg.set_default_timeout(20000)
    pg.goto(f'http://localhost:8771/beta/?liga={lid}&ansicht=draft');pg.wait_for_selector('.ow-in .k',timeout=40000)
    for i in range(10):
        if pg.locator('[data-a=dpick]').count():break
        pg.wait_for_timeout(1500)
    S('dran 360 dunkel',pg)
    if pg.locator('[data-a=dpick]').count():pg.locator('[data-a=dpick]').first.click();S('bestaetigen',pg)
    c2,q=ctx(b,3);q.set_default_timeout(60000);q.goto(f'http://localhost:8771/beta/?liga={l2}');q.wait_for_selector('.card.mu');q.evaluate("window.fflOwnOpen('kader')");q.wait_for_selector('.ow-r');q.locator('#own [data-a=pl]').first.click();q.wait_for_selector('.ow-wt');S('kader blatt',q);q.keyboard.press('Escape')
    q.locator('#own .tabs [data-view=markt]').click();S('markt',q);q.locator('[data-a=add]').first.click();S('holen',q);q.keyboard.press('Escape');q.locator('#own .tabs [data-view=liga]').click();q.locator('[data-a=cfg]').click();S('regeln',q)
    c3,d=ctx(b,1,w=1280,h=850);d.goto(f'http://localhost:8771/beta/?liga={lid}&ansicht=draft');d.wait_for_selector('.ow-in .k',timeout=40000);d.screenshot(path='/tmp/pg/qdesk.png')
