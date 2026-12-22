import sys,subprocess,re;sys.path.insert(0,'/tmp/pg')
from ui1 import *
lid=open('/tmp/pg/lid2').read()
def sql(q):return subprocess.run(['psql','-h','/tmp/pg','-p','5499','-U','postgres','-d','t','-qtA','-c',q],capture_output=True,text=True).stdout.strip()
with sync_playwright() as p:
    b=br(p);c3,q=ctx(b,3);q.set_default_timeout(12000)
    q.goto(f'http://localhost:8771/beta/?liga={lid}');q.wait_for_selector('.card.mu',timeout=60000);q.wait_for_timeout(1500)
    q.locator('#uxnav button, #uxnav a',has_text='Aufstellen').first.click();q.wait_for_timeout(1500)
    Q=f"select starters from lineups where league_id='{lid}' and week=16 and roster_id=(select roster_id from members where league_id='{lid}')";a=sql(Q)
    print(q.locator('#ffe').evaluate("e=>[...e.querySelectorAll('button,[role=button],[data-slot]')].slice(0,14).map(x=>x.outerHTML.slice(0,140)).join('\\n')"))
    q.locator('[data-slot="1"] .sb').first.click();q.wait_for_timeout(800);print(q.evaluate("[...document.querySelectorAll('button')].filter(x=>x.offsetParent&&/Black|Mason|Montgomery/.test(x.textContent)).map(x=>x.outerHTML.slice(0,120)).join(String.fromCharCode(10))"));q.screenshot(path='k01.png')
    q.locator('[data-pick="13414"]').first.click();q.wait_for_timeout(3500);z=sql(Q);print('gespeichert',a!=z,q.locator('#ffe-st').inner_text());q.screenshot(path='k02.png')
