import sys,subprocess,re;sys.path.insert(0,'/tmp/pg')
from ui1 import *
lid=open('/tmp/pg/lid2').read()
n=[0]
def sql(q):
    r=subprocess.run(['psql','-h','/tmp/pg','-p','5499','-U','postgres','-d','t','-qtA','-c',q],capture_output=True,text=True);return (r.stdout+r.stderr).strip()
with sync_playwright() as p:
    b=br(p);c,pg=ctx(b,3);pg.set_default_timeout(15000)
    def S(t,q=None):
        q=q or pg;n[0]+=1;q.wait_for_timeout(700);q.screenshot(path=f'/tmp/pg/h{n[0]:02d}.png');print(n[0],t,q.errs,q.locator('.ow-s .ow-e').all_inner_texts(),q.locator('.ow-t').all_inner_texts())
    pg.goto(f'http://localhost:8771/beta/?liga={lid}');pg.wait_for_selector('.card.mu',timeout=90000);pg.wait_for_timeout(1500)
    nav=lambda t:pg.locator('#uxnav button, #uxnav a',has_text=t).first.click()
    nav('Kader');pg.wait_for_selector('#own .tabs');nav('Tabelle');S('tabelle');print('hub zu',pg.locator('#own').count())
    nav('Kader');pg.wait_for_selector('#own .tabs');pg.locator('[data-view=markt]').first.click();S('markt');pg.fill('[data-i=q]','jets');S('suche jets')
    pg.locator('[data-a=add]').first.click();S('waiver holen');pg.select_option('#ad-d',index=1);pg.locator('.ow-s [data-ok]').click();pg.wait_for_timeout(1500);S('nach')
    pg.locator('[data-view=trades]').click();S('trades');pg.locator('[data-view=liga]').click();pg.locator('h3',has_text='Protokoll').scroll_into_view_if_needed();S('liga')
    nav('Aufstellen');pg.wait_for_timeout(1500);S('aufstellen');print(pg.locator('button:visible').all_inner_texts()[-25:])
    nav('Mehr');S('mehr')
