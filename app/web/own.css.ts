/** Aussehen der Liga-Verwaltung: nutzt die Farben der App (--k-*), dieselben Kanten, Pillen und die kursive Anton-Überschrift. */
export const OWN_CSS = `
#own{position:fixed;left:0;right:0;bottom:0;top:var(--own-top,0px);z-index:59;background:var(--k-sunk,#e9ebef);overflow:auto;overscroll-behavior:contain;font:15px/1.45 Inter,system-ui,sans-serif;color:var(--k-ink,#13161b);padding-bottom:calc(150px + env(safe-area-inset-bottom));-webkit-overflow-scrolling:touch}
#own.solo{top:0;z-index:99998;padding-top:env(safe-area-inset-top);padding-bottom:calc(60px + env(safe-area-inset-bottom))}
#own *,.ow-s *{box-sizing:border-box}
#own .in{max-width:880px;margin:0 auto;padding:12px 14px}
#own h2,.ow-s h2{margin:0;font:900 italic 24px/1.1 Anton,Inter,sans-serif;letter-spacing:.01em}
#own h3,.ow-s h3{margin:18px 0 8px;font:800 italic 16px/1.2 Inter,sans-serif;display:flex;align-items:baseline;gap:8px;justify-content:space-between}
#own h3 small{font:600 13px Inter,sans-serif;color:var(--k-mute,#5f6672)}
.ow-s .sh>h2{margin:0 0 12px}
#own p,.ow-s p{margin:6px 0 10px}.ow-m{color:var(--k-mute,#5f6672);font-size:13.5px}
#own .top{display:flex;align-items:center;gap:8px;justify-content:space-between;min-height:44px}
#own .top>div:first-child{min-width:0}#own .top h2{padding-right:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#own .tabs{position:sticky;top:0;z-index:5;background:var(--k-sunk,#e9ebef);margin:0 -14px;padding:8px 14px;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px}
#own .tabs button{position:relative;min-height:44px;border:0;border-radius:10px;background:none;color:var(--k-mute,#5f6672);font:700 13.5px Inter,sans-serif;cursor:pointer;padding:0 2px}
#own .tabs button[aria-selected=true]{background:var(--k-chip-on,#13161b);color:var(--k-chip-on-ink,#fff)}
#own .tabs i{position:absolute;top:3px;right:5px;min-width:18px;height:18px;border-radius:9px;background:#e0142a;color:#fff;font:800 11px/18px Inter,sans-serif;padding:0 4px;text-align:center}
.ow-c{background:var(--k-surface,#fff);border:1px solid var(--k-line,#dde0e6);border-radius:14px;padding:12px 14px;margin:0 0 10px}
.ow-c.hot{border-color:#e0142a;box-shadow:0 0 0 1px #e0142a}
.ow-l{background:var(--k-surface,#fff);border:1px solid var(--k-line,#dde0e6);border-radius:14px;overflow:hidden;margin:0 0 10px}
.ow-r{display:grid;grid-template-columns:44px minmax(0,1fr) auto;gap:10px;align-items:center;min-height:56px;padding:6px 6px 6px 10px;border-top:1px solid var(--k-line,#dde0e6);width:100%;text-align:left;background:none;color:inherit;font:inherit;border-radius:0!important;margin:0}
.ow-l>.ow-r:first-child{border-top:0}
button.ow-r{border-left:0;border-right:0;border-bottom:0;cursor:pointer;padding-right:12px}
.ow-r .nm{min-width:0}.ow-r .nm b{display:block;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ow-r .nm small{display:block;font-size:12.5px;color:var(--k-mute,#5f6672);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.ow-r .rt{display:flex;align-items:center;gap:8px}.ow-r .v{text-align:right;font:700 15px Inter,sans-serif;font-variant-numeric:tabular-nums}.ow-r .v small{display:block;font:500 11.5px Inter,sans-serif;color:var(--k-mute,#5f6672)}
.ow-p{display:inline-grid;place-items:center;width:40px;height:26px;border-radius:7px;background:var(--pc,#c9ced6);color:#14171c;font:800 12px Inter,sans-serif}
.ow-r .nm .k{color:inherit;opacity:.86}.ow-r .nm .k b,.ow-in .nm .k b{display:inline;text-decoration:none}
.ow-r .nm .k{white-space:normal}@media(max-width:560px){.ow-r.inf .rt:has([data-a=dpick]) [data-a=dq]{display:none}}
.ow-r.inf{grid-template-columns:minmax(0,1fr) auto;padding-left:0}.ow-in{display:grid;grid-template-columns:44px minmax(0,1fr);gap:10px;align-items:center;min-height:56px;padding:4px 0 4px 10px;margin:0;border:0;border-radius:0;background:none;color:inherit;font:inherit;text-align:left;cursor:pointer}.ow-in .nm b{text-decoration:underline;text-decoration-thickness:1px;text-underline-offset:3px;text-decoration-color:var(--k-line2,#c9cdd5)}.ow-in:focus-visible{outline:3px solid #2f80ed;outline-offset:-3px}
.ow-ti{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin:12px 0}.ow-ti>div{background:var(--k-surface2,#f5f6f8);border-radius:10px;padding:9px 4px;text-align:center}.ow-ti.z{grid-template-columns:1fr 1fr}.ow-ti b{display:block;font:800 18px/1.2 Inter,sans-serif;font-variant-numeric:tabular-nums;white-space:nowrap}.ow-ti small{display:block;font-size:11.5px;color:var(--k-mute,#5f6672)}
.ow-wt{overflow-x:auto;border:1px solid var(--k-line,#dde0e6);border-radius:12px;margin:0 0 10px}.ow-wt table{border-collapse:separate;border-spacing:0;width:100%;font-size:13px;font-variant-numeric:tabular-nums}.ow-wt th,.ow-wt td{padding:8px 9px;text-align:right;white-space:nowrap;border-top:1px solid var(--k-line,#dde0e6)}.ow-wt thead th{border-top:0;font-weight:700;color:var(--k-mute,#5f6672)}.ow-wt tr>:first-child{position:sticky;left:0;background:var(--k-surface,#fff);text-align:center;font-weight:700}.ow-wt td:nth-child(2),.ow-wt th:nth-child(2){text-align:left}
.ow-wt td.p{position:relative;min-width:74px}.ow-wt td.p i{position:absolute;left:4px;top:5px;bottom:5px;max-width:calc(100% - 8px);border-radius:4px;background:var(--k-def-soft,rgba(11,143,128,.16))}.ow-wt td.p b{position:relative}.ow-wt .no td,.ow-wt .pg td{color:var(--k-mute,#5f6672)}.ow-wt .no td[colspan],.ow-wt .pg td[colspan]{text-align:left}
.ow-s .sh.big{height:calc(100dvh - 40px - env(safe-area-inset-top));display:flex;flex-direction:column}.ow-s .sh.big .bd{flex:1 0 auto}.ow-s .sh.big .ft{align-items:flex-end;flex-direction:row-reverse}.ow-s .sh.big .ft>[data-no]{flex:0 1 auto}.ow-s .sh.big .ft>[data-no]:only-child{flex:1}.ow-pf{flex:1 1 auto}.ow-s .sh.big .ft .ow-b{padding-left:10px;padding-right:10px}.ow-pf:empty{display:none}.ow-pf p{margin:0 0 8px}.ow-pf>div{display:flex;gap:8px}.ow-pf>div .ow-b{flex:1}.ow-pf>div:empty{display:none}.ow-bd td.pk{cursor:pointer}
.ow-inj{color:#b4121f;font-weight:700}html[data-theme=dark] .ow-inj,.dark .ow-inj{color:#ff8a96}
.ow-b{margin:0;min-height:44px;padding:10px 16px;border-radius:10px;border:0;background:#e0142a;color:#fff;font:800 15px Inter,sans-serif;cursor:pointer}
.ow-b.sec{background:var(--k-chip,#eceef1);color:var(--k-ink,#13161b)}.ow-b.w{width:100%}.ow-b:disabled{opacity:.5;cursor:not-allowed}.ow-b.dg{background:none;color:#b4121f;box-shadow:inset 0 0 0 1.5px currentColor}
#own .top .ow-b.sec,#own .top .ow-i,#own h3 .ow-b.sec,#ow-v>.ow-b.sec,#ow-v>.ow-w .ow-b.sec,#ow-ml>.ow-b.sec,#ow-dp>.ow-b.sec{background:var(--k-surface,#fff);box-shadow:inset 0 0 0 1px var(--k-line2,#c9cdd5)}
.ow-i{width:44px;height:44px;flex:none;border-radius:12px;border:0;background:var(--k-chip,#eceef1);color:var(--k-ink,#13161b);display:grid;place-items:center;cursor:pointer;font:800 20px/1 Inter,sans-serif;position:relative}
.ow-i.on{background:#e0142a;color:#fff}.ow-i svg{width:21px;height:21px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.ow-i em{position:absolute;top:4px;right:4px;width:10px;height:10px;border-radius:50%;background:#e0142a;box-shadow:0 0 0 2px var(--k-sunk,#e9ebef)}
.ow-f{display:block;margin:12px 0 0}.ow-f>span,.ow-lb{display:block;font-weight:700;font-size:14px;margin:0 0 6px}.ow-f small,.ow-lb+small{display:block;color:var(--k-mute,#5f6672);font-size:12.5px;margin:4px 0 0}
.ow-f input:not([type=checkbox]):not([type=radio]),.ow-f select,.ow-f textarea{width:100%;min-height:48px;font:16px Inter,sans-serif;padding:10px 12px;border:1.5px solid var(--k-line2,#c9cdd5);border-radius:10px;background:var(--k-surface,#fff);color:inherit;outline:none}
.ow-f input:focus-visible,.ow-f select:focus-visible,.ow-b:focus-visible,.ow-i:focus-visible,.ow-ch button:focus-visible,#own .tabs button:focus-visible,button.ow-r:focus-visible{outline:3px solid #2f80ed;outline-offset:1px}
.ow-f.bad input,.ow-f.bad select{border-color:#b4121f}.ow-e{color:#b4121f;font-weight:700;font-size:14px;margin:8px 0 0}.ow-e:empty{display:none}
.ow-ch{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:2px 0 8px;margin:0 -14px;padding-left:14px;padding-right:14px}.ow-ch::-webkit-scrollbar{display:none}
.ow-ch button{flex:none;min-height:44px;min-width:48px;padding:0 13px;border-radius:22px;border:1.5px solid var(--k-line2,#c9cdd5);background:var(--k-surface,#fff);color:inherit;font:700 14px Inter,sans-serif;cursor:pointer}
.ow-ch button[aria-pressed=true]{background:var(--k-chip-on,#13161b);color:var(--k-chip-on-ink,#fff);border-color:transparent}
.ow-sg{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px}.ow-sg button{min-height:48px;border-radius:10px;border:1.5px solid var(--k-line2,#c9cdd5);background:var(--k-surface,#fff);color:inherit;font:700 14px/1.2 Inter,sans-serif;cursor:pointer;padding:4px 6px}
.ow-sg button small{display:block;font-weight:500;font-size:11.5px;color:var(--k-mute,#5f6672)}.ow-sg button[aria-pressed=true]{border-color:#e0142a;box-shadow:inset 0 0 0 1px #e0142a;background:linear-gradient(var(--k-acc-soft,rgba(224,20,42,.1)),var(--k-acc-soft,rgba(224,20,42,.1))),var(--k-surface,#fff)}
.ow-st{display:flex;align-items:center;gap:8px}.ow-st b{min-width:44px;text-align:center;font:800 18px Inter,sans-serif;font-variant-numeric:tabular-nums}.ow-st input{width:96px!important;min-height:44px;font:16px Inter,sans-serif;border:1.5px solid var(--k-line2,#c9cdd5);border-radius:10px;background:var(--k-surface,#fff);color:inherit;text-align:center;font-weight:800!important;appearance:textfield;-moz-appearance:textfield}
.ow-w{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:52px;border-top:1px solid var(--k-line,#dde0e6)}.ow-w:first-child{border-top:0}
.ow-bn{display:flex;gap:10px;align-items:center;justify-content:space-between;background:var(--k-surface,#fff);border:1px solid var(--k-line,#dde0e6);border-left:5px solid #e0142a;border-radius:12px;padding:10px 12px;margin:0 0 10px}.ow-bn.ok{border-left-color:#13a897}.ow-bn p{margin:0!important;font-size:14px}.ow-bn .ow-b{flex:none}
.ow-row{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}.ow-row .ow-b{flex:1 1 140px}
.ow-s{position:fixed;inset:0;z-index:100000;display:grid;align-items:end;justify-items:center;background:rgba(10,10,12,.5);font:15px/1.45 Inter,system-ui,sans-serif;color:var(--k-ink,#13161b)}
.ow-s .sh{width:min(560px,100%);max-height:calc(100dvh - 40px - env(safe-area-inset-top));overflow:auto;overscroll-behavior:contain;background:var(--k-surface,#fff);border-radius:18px 18px 0 0;padding:18px 16px 0}
.ow-s .ft{position:sticky;bottom:0;background:var(--k-surface,#fff);padding:12px 0 calc(16px + env(safe-area-inset-bottom));display:flex;gap:8px;margin-top:12px;border-top:1px solid var(--k-line,#dde0e6)}.ow-s .ft .ow-b{height:48px}.ow-s .ft .ow-b:last-child{flex:1}
.ow-s .ow-l{border-radius:12px}
@media(min-width:700px){.ow-s{align-items:center}.ow-s .sh{border-radius:18px}}
.ow-x{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:560px){.ow-x{grid-template-columns:1fr}}
.ow-ck{display:block;font:800 40px/1 Inter,sans-serif;font-variant-numeric:tabular-nums;letter-spacing:-.02em}.ow-ck.lo{color:#e0142a}
.ow-dr{position:sticky;top:60px;z-index:4;box-shadow:-14px 0 0 var(--k-sunk,#e9ebef),14px 0 0 var(--k-sunk,#e9ebef)}.ow-dr.hot{box-shadow:0 0 0 1px #e0142a,-14px 0 0 var(--k-sunk,#e9ebef),14px 0 0 var(--k-sunk,#e9ebef)}
.ow-bd{overflow:auto;border:1px solid var(--k-line,#dde0e6);border-radius:14px;background:var(--k-surface,#fff);margin-bottom:10px}
.ow-bd table{border-collapse:separate;border-spacing:3px;font-size:12px}.ow-bd th{font-weight:700;padding:4px;min-width:96px;max-width:110px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;position:sticky;top:0;background:var(--k-surface,#fff)}
.ow-bd td{height:50px;min-width:96px;max-width:110px;border-radius:7px;background:var(--k-surface2,#f5f6f8);padding:4px 6px;vertical-align:top;overflow:hidden}.ow-bd td b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.ow-bd td.pk{background:color-mix(in srgb,var(--pc) 38%,var(--k-surface,#fff))}.ow-bd td.cur{outline:3px solid #e0142a;outline-offset:-3px}.ow-bd td small{color:var(--k-mute,#5f6672)}
.ow-tag{display:inline-block;padding:2px 8px;border-radius:6px;background:var(--k-chip,#eceef1);font:700 12px/1.5 Inter,sans-serif}.ow-tag.g{background:var(--k-def-soft,rgba(11,143,128,.12));color:var(--k-def,#0b8f80)}.ow-tag.r{background:var(--k-acc-soft,rgba(224,20,42,.1));color:var(--k-acc,#e0142a)}
.ow-t{position:fixed;left:50%;bottom:calc(96px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:100002;width:max-content;max-width:min(92vw,440px);background:var(--k-chip-on,#13161b);color:var(--k-chip-on-ink,#fff);padding:12px 16px;border-radius:12px;font:600 14.5px/1.35 Inter,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.3)}
details.ow-c>summary{cursor:pointer;font-weight:700;min-height:32px;display:flex;align-items:center;justify-content:space-between;list-style:none}details.ow-c>summary::-webkit-details-marker{display:none}details.ow-c>summary::after{content:'›';font-size:22px;color:var(--k-mute,#5f6672);transition:transform .2s}details.ow-c[open]>summary::after{transform:rotate(90deg)}
html.own-solo #ffl-acc-p{z-index:100001}html.own-open #ux3fab{display:none!important}
.ow-pr{height:8px;border-radius:4px;background:var(--k-chip,#eceef1);overflow:hidden;margin:12px 0}.ow-pr i{display:block;height:100%;background:#e0142a;transition:width .3s}
.ow-ap{padding:6px 14px}.ow-ap small{display:block}.ow-x2{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:8px;align-items:end}
@media(max-width:560px){
#own,.ow-s{font-size:14px;line-height:1.35}#own .in{padding:6px 10px}
#own h2,.ow-s h2{font-size:20px}#own h3,.ow-s h3{font-size:14.5px;margin:12px 0 6px}#own h3 small{font-size:12px}#own p,.ow-s p{margin:4px 0 8px}.ow-m{font-size:12.5px}.ow-s .sh>h2{margin:0 0 8px}
#own .top{min-height:38px}#own .tabs{margin:0 -10px;padding:4px 10px}#own .tabs button{min-height:36px;font-size:13px}#own .tabs i{top:-2px;right:2px;min-width:16px;height:16px;font-size:10px;line-height:16px}
.ow-c{padding:8px 12px;border-radius:12px;margin:0 0 8px}.ow-l{border-radius:12px;margin:0 0 8px}
.ow-r{min-height:46px;grid-template-columns:32px minmax(0,1fr) auto;gap:8px;padding:4px 6px 4px 8px}.ow-in{min-height:46px;grid-template-columns:32px minmax(0,1fr);gap:8px;padding:3px 0 3px 8px}.ow-r.inf{padding-left:0;gap:6px}
.ow-r .nm b{line-height:1.25}.ow-r .nm small{font-size:11.5px;line-height:1.3}.ow-r .rt{gap:6px}.ow-r .v{font-size:13.5px;line-height:1.2}.ow-r .v small{font-size:10.5px}
.ow-p{width:32px;height:20px;border-radius:5px;font-size:10.5px}
.ow-b{min-height:36px;padding:7px 12px;font-size:13.5px;border-radius:9px;position:relative}.ow-i{width:36px;height:36px;min-height:36px;padding:0;border-radius:10px;font-size:17px}.ow-i svg{width:18px;height:18px}
.ow-b::after,.ow-i::after,.ow-ch button::after,#own .tabs button::after{content:'';position:absolute;inset:-4px -2px}.ow-ch button{position:relative}
.ow-f{margin:8px 0 0}.ow-f>span,.ow-lb{font-size:12.5px;margin:0 0 3px}.ow-f small,.ow-lb+small{font-size:11.5px}.ow-f input:not([type=checkbox]):not([type=radio]),.ow-f select,.ow-f textarea{min-height:40px;padding:6px 10px}.ow-x2 select{padding-right:4px;text-overflow:ellipsis}
.ow-ch{gap:5px;padding:3px 10px 7px;margin:0 -10px}.ow-ch button{min-height:34px;min-width:40px;padding:0 11px;font-size:12.5px}
.ow-sg{gap:5px}.ow-sg button{min-height:38px;font-size:12.5px;padding:3px 4px}.ow-sg button small{font-size:10.5px}
.ow-w{min-height:42px;gap:10px}.ow-bn{padding:8px 10px;margin:0 0 8px}.ow-bn p{font-size:13px}.ow-row{gap:6px;margin-top:10px}
.ow-ti{gap:5px;margin:8px 0}.ow-ti>div{padding:6px 3px}.ow-ti b{font-size:15.5px}.ow-ti small{font-size:10.5px}.ow-wt table{font-size:12px}.ow-wt th,.ow-wt td{padding:5px 7px}
.ow-s .sh{padding:14px 12px 0}.ow-s .ft{padding:8px 0 calc(10px + env(safe-area-inset-bottom));margin-top:8px;gap:6px}.ow-s .ft .ow-b{height:42px}.ow-pf p{margin:0 0 5px}.ow-pf>div{gap:6px}
.ow-st{gap:6px}.ow-st input{width:64px!important;min-height:36px;padding:4px}.ow-ck{font-size:28px}.ow-dr{top:44px}.ow-dk{display:grid;grid-template-columns:1fr 1fr;gap:6px;align-items:start}.ow-dk>*{margin-bottom:8px}.ow-dk>:only-child,.ow-dk>details[open]{grid-column:1/-1}.ow-ap{padding:3px 4px 3px 12px;min-height:44px}.ow-ap small{display:none}.ow-dk>details{padding:5px 12px;min-height:44px}
.ow-bd table{font-size:11px;border-spacing:2px}.ow-bd th{min-width:78px;max-width:88px;padding:3px}.ow-bd td{height:42px;min-width:78px;max-width:88px;padding:3px 5px;line-height:1.25}
}
@media(prefers-reduced-motion:reduce){.ow-pr i,details.ow-c>summary::after{transition:none}}
`;
