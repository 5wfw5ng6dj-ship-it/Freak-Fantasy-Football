import sys;sys.path.insert(0,'/tmp/pg')
from ui1 import *
d=json.load(open('/tmp/pg/dj.json'));lid=open('/tmp/pg/lid2').read();E={}
def walk(x,w):
    if isinstance(x,list):
        if len(x)>5 and isinstance(x[0],str) and isinstance(x[1],str) and isinstance(x[3],(int,float)):E[(x[0],w)]=(x[3],x[1])
        else:[walk(y,w) for y in x]
    elif isinstance(x,dict):[walk(y,w) for y in x.values()]
for w,x in enumerate(d['weeks']):walk(x,w+1)
ok=0;bad=[]
with sync_playwright() as p:
    b=br(p);c,pg=ctx(b,3);pg.set_default_timeout(60000);pg.goto(f'http://localhost:8771/beta/?liga={lid}');pg.wait_for_selector('.card.mu');pg.evaluate("window.fflOwnOpen()");pg.wait_for_selector('#own .tabs');pg.wait_for_timeout(2500)
    for t in ['3','7','12']:
        pg.select_option('[data-c=team]',t);pg.wait_for_timeout(300)
        for i in pg.evaluate("[...document.querySelectorAll('#own [data-a=pl]')].map(x=>x.dataset.id)"):
            pg.locator(f'#own [data-a=pl][data-id="{i}"]').first.click();pg.wait_for_selector('.ow-wt, .ow-sx .ow-c');n=pg.locator('.ow-s h2').inner_text()
            rows=pg.evaluate("document.querySelector('[data-seg=yr] [aria-pressed=true]')?.dataset.v>'2025'||!document.querySelector('[data-seg=yr]')?[...document.querySelectorAll('.ow-wt tbody tr:not(.no):not(.pg)')].map(r=>[r.children[0].textContent,r.querySelector('td.p b').textContent]):[]");pg.keyboard.press('Escape')
            for w,v in rows:
                if (n,int(w)) in E:
                    a=float(v.replace('.','').replace(',','.'));e,pos=E[(n,int(w))]
                    if abs(a-e)<=.11:ok+=1
                    else:bad.append((n,pos,w,a,e))
    print(pg.errs)
print(ok,len(bad),bad[:15])
