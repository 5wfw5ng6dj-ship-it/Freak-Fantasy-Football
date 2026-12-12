/* ---------- Popup (Silver-Fenster / Vice-Sprechblase) ---------- */
let POPSRC=null;
function openPop(html,title,kind,src){
  const p=$('#pop');POPSRC=src||null;p.className=kind==='ann'?'ann':'';delete p.dataset.pwo;
  if(state.look==='grid'&&!/^<div class="term"/.test(html)){const tmp=document.createElement('div');tmp.innerHTML=title||'';const fn=(tmp.textContent||'info').trim().replace(/[^\wÄÖÜäöüß+.-]+/g,'_').replace(/^_+|_+$/g,'').slice(0,40)||'info';html=`<div class="term" data-cmd="$ cat ${esc(fn)}.txt">${html}<span class="cur">█</span></div>`;title='&gt; '+esc(fn)+'.txt'}
  p.querySelector('.pop-t').innerHTML=title||'';p.querySelector('.pop-body').innerHTML=html;
  p.querySelector('.pop-hint').textContent=state.look==='silver'?L('Zum Schließen neben das Fenster tippen oder wischen','Tap or swipe beside the window to close'):'';
  p.hidden=false;p.querySelector('.pop-scroll').scrollTop=0;
}
let POPSTACK=[];
function closePop(){POPSTACK.length=0;const p=$('#pop');if(p){p.hidden=true;delete p.dataset.pwo}}
(()=>{let sx=0,sy=0,down=false;const bg=()=>document.querySelector('#pop .pop-bg');
  document.addEventListener('pointerdown',e=>{if(e.target===bg()){down=true;sx=e.clientX;sy=e.clientY}});
  document.addEventListener('pointerup',e=>{if(down){down=false;closePop()}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closePop()});
  document.addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('[data-tp]:not(button)')){e.preventDefault();e.target.click()}});})();

function pwHTML(i){const e=PWL[i];if(!e)return '';const gm=e.ws.find(g=>g[0].t===e.sd.t||g[1].t===e.sd.t),opp=gm?(gm[0].t===e.sd.t?gm[1]:gm[0]).t:null,mk=gm?gm[0].t+'-'+gm[1].t:'';
  return `<div class="pwnav"><button data-pw="-1" ${i?'':'disabled'} aria-label="${L('Vorherige Woche','Previous week')}">◀</button><b>${L('Woche','Week')} ${e.w}${byeOf(PWN,e.w)?' · BYE':''}${e.proj?' · '+L('Prognose','Forecast'):e.nxt?' · '+L('Endstand','Final'):''}</b><button data-pw="1" ${i<PWL.length-1?'':'disabled'} aria-label="${L('Nächste Woche','Next week')}">▶</button></div>
  <div class="rdots">${PWL.map((_,j)=>`<i class="${j===i?'on':''}"></i>`).join('')}</div>
  ${pwStatus(e)}<p class="pwhd"><span>${esc(nm(e.sd.t))}${opp!=null?' vs '+esc(nm(opp)):''}</span><b>${f1(e.p[3])}</b></p>${statList(e.p,e.w)}
  <p style="margin:10px 0 0"><a href="#woche" class="wlink" data-goto="${e.nxt?'p':e.w}" data-mk="${mk}">${L('Zum Matchup dieser Woche','Go to this week\'s matchup')} ↗</a></p>`}
function pwStatus(e){const t=nm(e.sd.t),bye=byeOf(PWN,e.w);let c,txt;if(e.p[8]==='bn'){const oa=ownerAt(PWN,e.w);if(oa!=null){c='b';txt=L(`Bank bei ${nm(oa)}`,`Bench for ${nm(oa)}`)}else{c='f';txt='Free Agent'}}else if(e.nxt||!e.proj){c='s';txt=L(`Aufgestellt bei ${t}`,`Started for ${t}`)}else{c='s';txt=L(`Aufgestellt bei ${t}`,`Started for ${t}`)}return `<span class="pwst ${c}">${esc(txt)}</span>${bye?' <span class="pwst y">BYE</span>':''}`}
function openPW(i){PWI=Math.max(0,Math.min(PWL.length-1,i));openPop(pwHTML(PWI),esc(PWN),'sheet');$('#pop').dataset.pwo='1'}
function stepPW(d){const n=PWI+d;if(n<0||n>=PWL.length)return;PWI=n;const b=$('#pop .pop-body');b.innerHTML=pwHTML(PWI);b.classList.remove('sl','sr');void b.offsetWidth;b.classList.add(d>0?'sl':'sr')}
function stepRW(d){if(!CUR)return;const n=RADW.i+d;if(n<0||n>=CUR.played.length)return;RADW.i=n;const el=$('.radar');if(el){if(el.tagName==='DETAILS')RADOPEN=el.open;el.outerHTML=radarHTML(CUR.played,CUR.g,CUR.last,n);hintify.keep=true;hintify();const r=$('.radar .rsw');r&&r.classList.add(d>0?'sl':'sr')}}
(()=>{let sx=0,sy=0,tg=null;
  document.addEventListener('pointerdown',e=>{tg=e.target.closest('.radar .rsw')?'r':(e.target.closest('#pop .pop-win')&&$('#pop').dataset.pwo)?'p':null;sx=e.clientX;sy=e.clientY});
  document.addEventListener('pointerup',e=>{if(!tg)return;const dx=e.clientX-sx,dy=e.clientY-sy,t=tg;tg=null;if(Math.abs(dx)<45||Math.abs(dx)<Math.abs(dy)*1.3)return;const d=dx<0?1:-1;t==='r'?stepRW(d):stepPW(d)});
  document.addEventListener('keydown',e=>{if($('#pop')&&!$('#pop').hidden&&$('#pop').dataset.pwo&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))stepPW(e.key==='ArrowRight'?1:-1)});})();
const POPLOOK=()=>state.look==='silver'||state.look==='vice'||state.look==='grid';
const BUBBLE='<svg viewBox="0 0 24 24"><path d="M4 4h16a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-8l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" fill="currentColor"/><circle cx="8" cy="10.5" r="1.4" fill="#160a22"/><circle cx="12" cy="10.5" r="1.4" fill="#160a22"/><circle cx="16" cy="10.5" r="1.4" fill="#160a22"/></svg>';
let HINTS=[];
function hintify(){
  if(!hintify.keep)HINTS=[];hintify.keep=false;const map=new Map();
  document.querySelectorAll('#app .hint').forEach(el=>{if(el.dataset.hz)return;el.dataset.hz=1;
    const html=el.innerHTML.trim().split(/\n\s*\n/).map((t,i,a)=>a.length>1?`<p class="hpara">${t.trim()}</p>`:t).join('');el.hidden=true;el.style.display='none';if(!html)return;
    let anchor=null;const card=el.closest('.card');if(card&&!el.closest('.pbx .pbio'))anchor=card.querySelector('h2,h3,h4');
    if(!anchor){let p=el.previousElementSibling;while(p&&p.classList&&p.classList.contains('hint'))p=p.previousElementSibling;if(p&&/^H[1-4]$/.test(p.tagName))anchor=p}
    const key=anchor||el.parentNode;
    if(map.has(key)){HINTS[map.get(key)]+='<div style="height:10px"></div>'+html;return}
    const i=HINTS.push(html)-1;map.set(key,i);
    const b=document.createElement('button');b.className='hintbtn';b.dataset.hint=i;b.setAttribute('aria-label',L('Erklärung anzeigen','Show explanation'));
    b.innerHTML=state.look==='vice'?BUBBLE:state.look==='grid'?'&gt;_':'?';
    if(anchor)anchor.appendChild(b);else el.parentNode.insertBefore(b,el)});
}