import sys,subprocess,re;sys.path.insert(0,'/tmp/pg')
from ui1 import *
lid=open('/tmp/pg/lid2').read()
n=[0]
def sql(q):
    r=subprocess.run(['psql','-h','/tmp/pg','-p','5499','-U','postgres','-d','t','-qtA','-c',q],capture_output=True,text=True);return (r.stdout+r.stderr).strip()
with sync_playwright() as p:
    b=br(p);c,pg=ctx(b,3);pg.set_default_timeout(15000)
    def S(t,q=None):
        q=q or pg;n[0]+=1;q.wait_for_timeout(700);q.screenshot(path=f'/tmp/pg/i{n[0]:02d}.png');print(n[0],t,q.errs,q.locator('.ow-t').all_inner_texts())
    pg.goto(f'http://localhost:8771/beta/?liga={lid}');pg.wait_for_selector('.card.mu',timeout=90000);pg.wait_for_timeout(1500)
    nav=lambda t:pg.locator('#uxnav button, #uxnav a',has_text=t).first.click()
    Q=f"select starters from lineups where league_id='{lid}' and week=16 and roster_id=(select roster_id from members where league_id='{lid}')"
    a=sql(Q);nav('Aufstellen');pg.wait_for_timeout(1500);pg.locator('#ffe-opt').click();pg.wait_for_timeout(4000);S('optimal');z=sql(Q);print(a==z,a,z)
    print(pg.locator('#ffe').inner_text()[-300:])
    nav('Kader');pg.wait_for_selector('#own .tabs');S('k');pg.locator('[data-a=pl]').last.click();pg.locator('[data-x=drop]').click();S('drop?');pg.locator('.ow-s [data-ok]').click();pg.wait_for_timeout(1200);S('entlassen');nav('Spieltag');S('spieltag')
    pg.locator('button',has_text='Aktualisieren').first.click();pg.wait_for_timeout(9000);S('neu gerechnet')
