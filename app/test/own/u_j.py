import sys,subprocess,re;sys.path.insert(0,'/tmp/pg')
from ui1 import *
lid=open('/tmp/pg/lid2').read()
n=[0]
def sql(q):
    r=subprocess.run(['psql','-h','/tmp/pg','-p','5499','-U','postgres','-d','t','-qtA','-c',q],capture_output=True,text=True);return (r.stdout+r.stderr).strip()
with sync_playwright() as p:
    b=br(p);c,pg=ctx(b,4,w=1280,h=850);pg.set_default_timeout(20000)
    def S(t,q=None):
        q=q or pg;n[0]+=1;q.wait_for_timeout(700);q.screenshot(path=f'/tmp/pg/j{n[0]:02d}.png');print(n[0],t,q.errs,q.locator('.ow-t').all_inner_texts(),q.locator('.ow-s .ow-e').all_inner_texts(),flush=True)
    def T(f):
        try:f()
        except Exception as e:print('!!',str(e)[:300],flush=True)
    def lineup():
        c3,q=ctx(b,3);q.set_default_timeout(12000)
        q.goto(f'http://localhost:8771/beta/?liga={lid}');q.wait_for_selector('.card.mu',timeout=60000);q.wait_for_timeout(1500)
        q.locator('#uxnav button, #uxnav a',has_text='Aufstellen').first.click();q.wait_for_timeout(1200)
        Q=f"select starters from lineups where league_id='{lid}' and week=16 and roster_id=(select roster_id from members where league_id='{lid}')";a=sql(Q)
        q.locator('#ffe button',has_text='Josh Allen').first.click();q.wait_for_timeout(600);q.locator('.sheet button.pk:visible').nth(1).click();q.wait_for_timeout(3500);z=sql(Q);print('Aufstellung gespeichert:',a!=z,q.locator('#ffe-st').inner_text());S('lineup',q);c3.close()
    T(lineup)
    def auk():
        pg.goto('http://localhost:8771/beta/');pg.locator('[data-c=own]').click();pg.fill('#nl-n','Auktion 26');pg.fill('#nl-t','Nordstadt');pg.fill('#nl-c','8');pg.locator('[data-seg=se] [data-v=\"2026\"]').click();S('neu desktop');pg.locator('.ow-s [data-ok]').click();pg.wait_for_url('**liga=99*');l=re.search(r'99\d{12}',pg.url)[0];pg.wait_for_selector('#own .tabs')
        pg.locator('[data-view=draft]').first.click();pg.locator('[data-a=dnew]').click();pg.locator('.ow-s [data-v=auction]').click();S('auktion setup');pg.locator('.ow-s [data-ok]').click();pg.wait_for_selector('[data-a=dq]')
        # Mitspieler tritt ueber den Link bei
        tok=sql(f"select token from join_links where league_id='{l}'") or ''
        pg.locator('details summary').first.click();pg.locator('[data-a=dctl][data-v=start]').click();pg.locator('.ow-s [data-ok]').click();pg.wait_for_timeout(1500);S('auktion');
        for i in range(10):
            if pg.locator('[data-a=dpick]').count() or pg.locator('[data-a=bid]').count():break
            pg.wait_for_timeout(1500)
        S('auktion gebot');
        if pg.locator('[data-a=bid]').count():pg.locator('[data-a=bid]').first.click();pg.wait_for_timeout(900);S('geboten')
        pg.locator('[data-a=dauto]').click();pg.wait_for_timeout(500);d=sql('select max(id) from fl_draft')
        for i in range(400):
            sql(f"update fl_draft set deadline=now() where id={d} and status='live'; select fl_d_tick({d},true)")
            if i%20==0 and sql(f'select status from fl_draft where id={d}')=='done':break
        print(sql(f"select status,cur from fl_draft where id={d}"),sql(f"select start_week,status from fl_league where league_id='{l}'"));open('/tmp/pg/lid3','w').write(l);pg.goto(f'http://localhost:8771/beta/?liga={l}');pg.wait_for_selector('.card.mu, #own .tabs',timeout=60000);pg.wait_for_timeout(2500);S('liga ab woche 16');print(pg.inner_text('body')[:500])
    T(auk)
