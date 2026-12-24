import sys,subprocess;sys.path.insert(0,'/tmp/pg')
from ui1 import *
lid=open('/tmp/pg/lid').read();l2=open('/tmp/pg/lid2').read();n=[0]
subprocess.run(['psql','-h','/tmp/pg','-p','5499','-U','postgres','-d','t','-qc',"update fl_draft set secs=300,deadline=now()+interval '5 min' where status='live'"])
with sync_playwright() as p:
    b=br(p);c,pg=ctx(b,1);pg.set_default_timeout(20000)
    def S(t,q):
        n[0]+=1;q.wait_for_timeout(500);q.screenshot(path=f'/tmp/pg/p{n[0]:02d}.png');print(n[0],t,q.errs,q.evaluate("document.querySelector('#own')?.scrollWidth"),flush=True)
    pg.goto(f'http://localhost:8771/beta/?liga={lid}&ansicht=draft');pg.wait_for_selector('.ow-in .k',timeout=40000);S('draft',pg)
    pg.mouse.wheel(0,500);S('scroll',pg);pg.locator('#ow-dp .ow-in').nth(2).click();pg.wait_for_selector('.ow-wt');S('info',pg);pg.keyboard.press('Escape')
    pg.locator('.ow-dk summary').click();pg.locator('[data-seg=dtab] [data-v=board]').click();pg.mouse.wheel(0,-900);S('board',pg)
    c2,q=ctx(b,3);q.set_default_timeout(60000);q.goto(f'http://localhost:8771/beta/?liga={l2}');q.wait_for_selector('.card.mu');q.evaluate("window.fflOwnOpen('kader')");q.wait_for_selector('.ow-r');S('kader',q)
    for v in ['markt','trades','liga']:q.locator(f'#own .tabs [data-view={v}]').click();S(v,q)
