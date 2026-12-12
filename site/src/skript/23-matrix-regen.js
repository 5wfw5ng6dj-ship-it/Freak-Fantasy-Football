/* ---------- Matrix-Regen ---------- */
let RAIN=null;
function rainSync(){
  const on=state.look==='grid',cv=$('#rain');if(!cv)return;
  if(!on){if(RAIN){cancelAnimationFrame(RAIN.raf);RAIN=null}return}
  if(RAIN)return;
  const ctx=cv.getContext('2d'),chars='アカサタナハマヤラワイキシチニヒミリ0123456789ﾊﾐﾋｰｳｼﾅﾓﾆｻﾜﾂｵﾘ';let W,H,cols,drops,fs=16;
  const size=()=>{W=cv.width=innerWidth;H=cv.height=innerHeight;cols=Math.ceil(W/fs);drops=Array.from({length:cols},()=>Math.random()*H/fs)};size();addEventListener('resize',size);
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;let last=0;
  const step=t=>{RAIN.raf=requestAnimationFrame(step);if(t-last<70)return;last=t;
    ctx.fillStyle='rgba(0,0,0,.09)';ctx.fillRect(0,0,W,H);ctx.font=fs+'px monospace';
    for(let i=0;i<cols;i++){const ch=chars[(Math.random()*chars.length)|0],y=drops[i]*fs;ctx.fillStyle=Math.random()<.03?'#c8ffd8':'#39ff7a';ctx.fillText(ch,i*fs,y);if(y>H&&Math.random()>.975)drops[i]=0;drops[i]+=reduce?0:1}};
  RAIN={raf:requestAnimationFrame(step)};
}