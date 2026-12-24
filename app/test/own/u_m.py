import sys;sys.path.insert(0,'/tmp/pg')
from ui1 import *
lid=open('/tmp/pg/lid').read();n=[0]
with sync_playwright() as p:
    b=br(p);c,pg=ctx(b,1);pg.set_default_timeout(15000)
    def S(t,q=None):
        q=q or pg;n[0]+=1;q.wait_for_timeout(500);q.screenshot(path=f'/tmp/pg/m{n[0]:02d}.png');print(n[0],t,q.errs,flush=True)
    pg.goto(f'http://localhost:8771/beta/?liga={lid}&ansicht=draft');pg.wait_for_selector('.ow-in .k',timeout=40000);S('liste')
    pg.mouse.wheel(0,500);S('liste gescrollt')
    pg.locator('#ow-dp .ow-in').nth(1).click();pg.wait_for_selector('.ow-wt',timeout=20000);S('info')
    pg.locator('.ow-s .sh').evaluate('e=>e.scrollTo(0,560)');S('info 2');pg.locator('.ow-s details summary').click();pg.locator('.ow-s .sh').evaluate('e=>e.scrollTo(0,9999)');S('info 3')
    print(pg.locator('.ow-pf').inner_text());pg.locator('.ow-pf [data-a=dq]').click();pg.wait_for_timeout(600);print(pg.locator('.ow-pf').inner_text())
    pg.locator('.ow-s [data-seg=yr] button').nth(1).click();pg.wait_for_timeout(2500);pg.locator('.ow-s .sh').evaluate('e=>e.scrollTo(0,0)');S('vorjahr');pg.keyboard.press('Escape');pg.wait_for_timeout(300);print('scroll erhalten',pg.evaluate("document.querySelector('#own').scrollTop"))
    pg.locator('[data-a=dpos][data-v=DB]').click();pg.wait_for_timeout(300);S('DB');pg.locator('#ow-dp .ow-in').first.click();pg.wait_for_selector('.ow-wt');S('DB info')
    for i in range(20):
        if pg.locator('.ow-pf [data-a=dpick]').count():break
        pg.wait_for_timeout(1500)
    S('dran im blatt');print(pg.locator('.ow-pf').inner_text())
    if pg.locator('.ow-pf [data-a=dpick]').count():pg.locator('.ow-pf [data-a=dpick]').click();S('ziehen?')
    c2,q=ctx(b,1,dark=True,w=1280,h=850);q.goto(f'http://localhost:8771/beta/?liga={lid}&ansicht=draft');q.wait_for_selector('.ow-in .k',timeout=40000)
    for pos in ['K','DEF']:
        q.locator(f'[data-a=dpos][data-v={pos}]').click();q.wait_for_timeout(300);q.locator('#ow-dp .ow-in').first.click();q.wait_for_selector('.ow-wt');S(pos,q);q.keyboard.press('Escape')
