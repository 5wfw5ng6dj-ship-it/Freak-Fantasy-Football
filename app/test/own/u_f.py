import sys,subprocess;sys.path.insert(0,'/tmp/pg')
from ui1 import *
lid=open('/tmp/pg/lid').read()
n=[0]
def sql(q):
    r=subprocess.run(['psql','-h','/tmp/pg','-p','5499','-U','postgres','-d','t','-qtA','-c',q],capture_output=True,text=True);return (r.stdout+r.stderr).strip()
for _ in range(5):sql("select fl_d_tick(max(id),true) from fl_draft")
print(sql("select status from fl_draft"))
sql(f"set request.uid='{U(2)}'")
tok=open('/tmp/pg/link').read().split('-')[-1]
print(sql(f"set request.uid='{U(2)}'; select join_league('{tok}',2); select fl_team_edit('{lid}',2,'Linden Lions','Leon')"))
with sync_playwright() as p:
    b=br(p);c,pg=ctx(b,1);c2,p2=ctx(b,2,dark=True)
    for q in (pg,p2):q.set_default_timeout(9000)
    def S(t,q=None):
        q=q or pg;n[0]+=1;q.wait_for_timeout(500);q.screenshot(path=f'/tmp/pg/f{n[0]:02d}.png');print(n[0],t,q.errs,q.locator('.ow-t').all_inner_texts(),q.locator('.ow-s .ow-e').all_inner_texts())
    pg.goto(f'http://localhost:8771/beta/?liga={lid}');pg.wait_for_selector('#own .tabs',timeout=30000)
    pg.locator('[data-view=kader]').click();S('kader');pg.locator('[data-a=pl]').nth(1).click();S('spieler');pg.keyboard.press('Escape')
    pg.locator('[data-view=markt]').first.click();S('markt');pg.locator('[data-a=add]').first.click();S('holen')
    pg.locator('.ow-s [data-ok]').click();S('fehler');pg.select_option('#ad-d',index=1);pg.locator('.ow-s [data-ok]').click();pg.wait_for_timeout(1200);S('geholt')
    pg.locator('[data-view=trades]').click();S('trades');pg.locator('[data-a=trade]').click();pg.select_option('#tr-t','2');pg.locator('.ow-s [data-k]').nth(1).check();S('trade w');pg.locator('[data-seg=side] [data-v=g]').click();pg.locator('.ow-s [data-k]').nth(3).check();pg.locator('.ow-s [data-ok]').click();S('pruefen')
    pg.locator('.ow-s [data-ok]').click();pg.wait_for_timeout(1200);S('gesendet')
    p2.goto(f'http://localhost:8771/beta/?liga={lid}&ansicht=trades');p2.wait_for_selector('#own .tabs',timeout=30000);S('p2 trades',p2);p2.locator('[data-a=tyes]').click();S('annehmen',p2);p2.locator('.ow-s [data-ok]').click();p2.wait_for_timeout(1000);S('angenommen',p2)
    p2.locator('[data-a=notes]').click();S('notes',p2);p2.keyboard.press('Escape');p2.locator('[data-view=markt]').click();S('markt dunkel',p2);p2.locator('[data-view=liga]').click();S('liga',p2)
    pg.locator('[data-view=liga]').click();pg.locator('[data-a=undo]').first.scroll_into_view_if_needed();S('protokoll')
