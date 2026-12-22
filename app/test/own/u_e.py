import sys,subprocess;sys.path.insert(0,'/tmp/pg')
from ui1 import *
lid=open('/tmp/pg/lid').read();link=open('/tmp/pg/link').read()
n=[0]
def sql(q):
    r=subprocess.run(['psql','-h','/tmp/pg','-p','5499','-U','postgres','-d','t','-qtA','-c',q],capture_output=True,text=True);return (r.stdout+r.stderr).strip()
with sync_playwright() as p:
    b=br(p);c,pg=ctx(b,1);c2,p2=ctx(b,2,dark=True)
    def S(t,q=None):
        q=q or pg;n[0]+=1;q.wait_for_timeout(500);q.screenshot(path=f'/tmp/pg/e{n[0]:02d}.png');print(n[0],t,q.errs,q.locator('.ow-t').all_inner_texts())
    p2.goto(link);p2.wait_for_timeout(5000);S('beitritt',p2);print(p2.locator('#ffl-acc-p').all_inner_texts())
    pg.goto(f'http://localhost:8771/beta/?liga={lid}');pg.wait_for_selector('#own .tabs',timeout=30000);pg.wait_for_timeout(3000)
    for i in range(12):
        if 'Du bist dran' in pg.inner_text('#ow-v'):break
        pg.wait_for_timeout(2500)
    S('dran');pg.locator('[data-a=dpick]').nth(2).click();S('pick?');pg.locator('.ow-s [data-ok]').click();pg.wait_for_timeout(1500);S('gezogen')
    pg.locator('[data-seg=dtab] [data-v=board]').click();S('board');pg.locator('[data-seg=dtab] [data-v=me]').click();S('mein');pg.locator('[data-seg=dtab] [data-v=q]').click();S('merk')
    pg.locator('[data-a=dauto]').click();pg.wait_for_timeout(800);S('auto')
    did=sql(f"select max(id) from fl_draft where league_id='{lid}'")
    for _ in range(8):sql(f"select fl_d_tick({did},true)")
    print(sql(f"select status,cur from fl_draft where id={did}"));pg.wait_for_timeout(9000);S('fertig')
    pg.reload();pg.wait_for_selector('#own .tabs');pg.wait_for_timeout(800);S('kader')
    pg.locator('[data-a=pl]').nth(1).click();S('spieler');pg.keyboard.press('Escape')
    pg.locator('[data-view=markt]').click();S('markt');pg.locator('[data-a=add]').first.click();S('holen')
    pg.locator('.ow-s [data-ok]').click();pg.wait_for_timeout(300);S('fehler')
