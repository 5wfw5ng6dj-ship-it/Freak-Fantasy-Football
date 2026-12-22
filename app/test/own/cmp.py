import sys;sys.path.insert(0,'/tmp/pg')
from ui1 import *
lid=open('/tmp/pg/lid2').read()
F=['data','roster','sched','raw','opp','hist','jn','extra','pinfo','bye']
def diff(a,b,p,o,tol=1e-6):
    if type(a)!=type(b) and not(isinstance(a,(int,float)) and isinstance(b,(int,float))): o.append((p,a,b));return
    if isinstance(a,dict):
        for k in set(a)|set(b):
            if k in a and k in b:diff(a[k],b[k],p+'/'+k,o)
            else:o.append((p+'/'+k,a.get(k,'FEHLT'),b.get(k,'FEHLT')))
    elif isinstance(a,list):
        if len(a)!=len(b):o.append((p,len(a),len(b)))
        for i,(x,y) in enumerate(zip(a,b)):diff(x,y,f'{p}/{i}',o)
    elif isinstance(a,(int,float)) and not isinstance(a,bool):
        if abs(a-b)>tol:o.append((p,a,b))
    elif a!=b:o.append((p,a,b))
R={}
with sync_playwright() as p:
    b=br(p)
    for l in ['1389959398931070976',lid]:
        c,pg=ctx(b,3 if l==lid else 20);pg.route('**/ligen/**',lambda r:r.abort());pg.route('**/data.json',lambda r:r.abort())
        pg.goto(f'http://localhost:8771/beta/?liga={l}');pg.wait_for_selector('.card.mu',timeout=100000);pg.wait_for_timeout(6000)
        R[l]=pg.evaluate("async F=>{const o={};for(const f of F){try{o[f]=await (await fetch(f+'.json')).json()}catch(e){o[f]=String(e).slice(0,80)}}return o}",F);print(l,{k:len(json.dumps(v)) for k,v in R[l].items()},pg.errs)
a,b_=R.values()
def canon(x):
    if isinstance(x,dict):return {k:canon(v) for k,v in x.items()}
    if isinstance(x,list):
        y=[canon(v) for v in x]
        return sorted(y,key=lambda v:json.dumps(v,sort_keys=True)) if y and all(isinstance(v,list) for v in y) else y
    return round(x,4) if isinstance(x,float) else x
json.dump([a,b_],open('/tmp/pg/cmp.json','w'))
a={k:canon(v) for k,v in a.items()};b_={k:canon(v) for k,v in b_.items()}
for f in F:
    o=[];diff(a[f],b_[f],'',o);print(f,len(o),[(x[0],str(x[1])[:60],str(x[2])[:60]) for x in o[:6]])
