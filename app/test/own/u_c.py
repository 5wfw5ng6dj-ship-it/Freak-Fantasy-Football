import sys,subprocess;sys.path.insert(0,'/tmp/pg')
from ui1 import *
lid=open('/tmp/pg/lid').read()
n=[0]
def sql(q):return subprocess.run(['psql','-h','/tmp/pg','-p','5499','-U','postgres','-d','t','-qtA','-c',q],capture_output=True,text=True).stdout.strip()
with sync_playwright() as p:
    b=br(p);c,pg=ctx(b,1)
    def S(t):
        n[0]+=1;pg.wait_for_timeout(500);pg.screenshot(path=f'/tmp/pg/c{n[0]:02d}.png');print(n[0],t,pg.errs,pg.locator('.ow-t').all_inner_texts())
    pg.goto(f'http://localhost:8771/beta/?liga={lid}');pg.wait_for_selector('#own .tabs',timeout=30000);pg.wait_for_timeout(500)
    pg.locator('[data-a=share]').first.click();pg.wait_for_timeout(800);S('share');link=pg.evaluate('navigator.clipboard.readText()');print(link);open('/tmp/pg/link','w').write(link)
    print(pg.locator('body').inner_text()[-300:])
    pg.keyboard.press('Escape');pg.reload();pg.wait_for_selector('#own .tabs',timeout=30000)
    pg.locator('[data-a=cfg]').click();S('cfg');pg.locator('[data-ok]').click();pg.wait_for_timeout(1200);S('cfg saved')
    pg.locator('[data-view=draft]').first.click();S('draft leer');pg.locator('[data-a=dnew]').click();S('setup');pg.locator('[data-rnd]').click();pg.locator('.ow-s [data-v=\"300\"]').click();pg.locator('.ow-s [data-ok]').click();pg.wait_for_timeout(2500);S('raum vor')
    pg.locator('[data-a=dq]').nth(3).click();pg.locator('[data-a=dq]').nth(5).click();S('merkliste')
    pg.locator('details summary').first.click();pg.locator('[data-a=dctl][data-v=start]').click();S('start?');pg.locator('.ow-s [data-ok]').click();pg.wait_for_timeout(2500);S('live')
