import sys;sys.path.insert(0,'/tmp/pg')
from ui1 import *
IDB="""(fn)=>new Promise((res,rej)=>{const r=indexedDB.open('ffl-cache',1);r.onsuccess=()=>{const s=r.result.transaction('results','readwrite').objectStore('results'),q=s.get('1389959398931070976');q.onsuccess=()=>{const v=q.result;if(!v)return res(null);if(fn==='alt'||fn==='altanders'){v.ts-=7*3600e3;if(fn==='altanders')v.files.data.weeks[0][0][0].o+=1;const w=s.put(v,'1389959398931070976');w.onsuccess=()=>res('ok')}else res([v.ts,v.files.data.weeks[0][0][0].o])}}})"""
with sync_playwright() as p:
    b=br(p)
    for ver,url in [('alt live','https://freakfantasyfootball.com/app/'),('neu','http://localhost:8771/app/')]:
        c=b.new_context(viewport={'width':390,'height':844},locale='de-DE',service_workers='block');pg=c.new_page();errs=[];pg.on('pageerror',lambda e:errs.append(str(e)[:200]))
        U=url+'?liga=1389959398931070976'
        def go():pg.goto(U);pg.wait_for_selector('.card.mu',timeout=60000)
        go();
        for i in range(20):
            pg.wait_for_timeout(1000)
            if pg.evaluate(IDB,'x'):break
        T=lambda:pg.locator('#ffl-upd').count()
        pg.evaluate(IDB,'alt');go();pg.wait_for_timeout(9000);print(ver,'| nur abgelaufen, gleiche Daten -> Hinweis:',T())
        pg.evaluate(IDB,'altanders');go();
        try:pg.wait_for_selector('#ffl-upd',timeout=30000)
        except Exception:print(ver,'kein Hinweis');continue
        nav=[];pg.on('framenavigated',lambda f:nav.append(1));pg.locator('#ffl-upd button').click();pg.wait_for_timeout(12000);print(ver,'| geänderte Daten, sofort getippt -> Hinweis erneut:',T(),'neu geladen:',len(nav),errs)
        go();pg.wait_for_timeout(8000);print(ver,'| danach App neu geöffnet -> Hinweis:',T())
