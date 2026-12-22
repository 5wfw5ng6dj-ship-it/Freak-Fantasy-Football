import os,json,sys
from playwright.sync_api import sync_playwright
U=lambda i:'00000000-0000-0000-0000-0000000001%02d'%i
FAKE=open('/home/claude/ffapp/app/test/cloud/fakeclient.js').read()
def ctx(b,i,dark=False,w=390,h=844,path='beta'):
    c=b.new_context(viewport={'width':w,'height':h},locale='de-DE',color_scheme='dark' if dark else 'light',device_scale_factor=1,service_workers='block',has_touch=w<700,permissions=['clipboard-read','clipboard-write'])
    c.add_init_script(f"localStorage.setItem('fake-uid','{U(i)}');localStorage.setItem('fake-mail','m{i}@x.de');"+FAKE)
    pg=c.new_page();pg.errs=[]
    pg.on('pageerror',lambda e:pg.errs.append(str(e)[:300]))
    pg.route('**/config.json',lambda r:r.fulfill(json={'supabaseUrl':'http://localhost:8772','supabaseAnonKey':'x'}))
    return c,pg
def br(p):return p.chromium.launch(proxy={'server':os.environ['HTTPS_PROXY'],'bypass':'localhost,127.0.0.1'})
_c=ctx
def ctx(b,i,**k):
    c,pg=_c(b,i,**k);c.add_init_script(f"localStorage.setItem('ffl-haspw:{U(i)}','1')");return c,pg
