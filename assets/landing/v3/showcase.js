'use strict';
(()=>{
const $=s=>document.querySelector(s);
const stage=$('#arc'),hub=$('#sourcechip'),track=$('#wheel'),title=$('#family'),vendor=$('#provider');
const canvas=$('#filaments'),ctx=canvas.getContext('2d');
if(!ctx||!window.Path2D||!window.ResizeObserver||!window.IntersectionObserver)return;
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const {hypot,sin,cos,abs,PI,min,max,round}=Math, TAU=2*PI;
const cards=[...track.querySelectorAll('.pod')],count=cards.length;
const key=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}0-9]/gu,'');
const models=cards.map((el,i)=>{
 const name=el.querySelector('b').textContent,provider=el.querySelector('small').textContent;
 el.hidden=true;el.dataset.n=i;el.setAttribute('aria-hidden','true');el.title=name+' · '+provider;
 const image=el.querySelector('img');
 if(image.naturalWidth)el.classList.add('loaded');
 else image.addEventListener('load',()=>el.classList.add('loaded'),{once:true});
 return {name,provider,image}
});
const requested=key(new URLSearchParams(location.search).get('model')||'');
const initial=models.findIndex(m=>key(m.name)===requested);
track.setAttribute('role','slider');
track.setAttribute('aria-valuemin','1');track.setAttribute('aria-valuemax',count);
track.setAttribute('aria-describedby','gesture');
$('#modelstage').classList.add('ready');
const clip=(v,a=0,b=1)=>min(max(v,a),b), rem=(v,n)=>(v%n+n)%n, wrap=v=>rem(v,count);
const near=v=>wrap(v+count*.5)-count*.5;
const ease=v=>{let u=clip(v);return u*u*(3-2*u)};
const theme={pale:'#e2ffc1',mint:'#b6ff72',lime:'#90ee41',mid:'#7dc63b',leaf:'#589f39',green:'#50825b'};

const cruise=.44;
let preloaded=false;
let W,H,X,ratio,small,R,size,chip,step,centerY,limit;
let spin=initial<0?max(0,models.findIndex(m=>m.name===track.dataset.initial)):initial;
let clock=2.75,front=-1,vel=cruise,aim=null,paused=false,grip=null;
let raf=0,last=0,visible=false,burst=-10,mx=0,my=0,tx=0,ty=0;
function describe(){
 const manual='Use the arrow keys or drag horizontally to change the model.';
 $('#gesture').textContent=reduce.matches?manual:manual+' Press Space to '+(paused?'resume':'pause')+' automatic rotation.';
}
function nameAt(i){
 if(i===front)return;
 front=i;
 title.textContent=models[i].name;vendor.textContent=models[i].provider;
 track.setAttribute('aria-valuenow',i+1);
 track.setAttribute('aria-valuetext',models[i].name+' by '+models[i].provider);
}

// Match the chip and the circuit traces to the space available on this screen.
function measure(){
 const width=stage.clientWidth,height=stage.clientHeight;
 const density=min(window.devicePixelRatio||1,width<780?2.5:1.8);
 if(!width||!height||(width===W&&height===H&&density===ratio))return;
 W=width;H=height;ratio=density;
 canvas.width=round(W*ratio);canvas.height=round(H*ratio);
 ctx.setTransform(ratio,0,0,ratio,0,0);
 small=W<720;X=W/2;R=W*.462;centerY=H*.277;
 chip=min(126,H*(small?.225:.236),W*.203)*.97;
 size=min(W*(small?.139:.085),H*.186,107);
 step=max(size*1.6,W/10.8);
 limit=1.7*R/step;
 stage.style.setProperty('--logo',size+'px');
 stage.style.setProperty('--chip',chip+'px');
 preloaded=false;bake();render()
}

// Cache the board, lights and contact pads independently of the moving traces.
function glowStamp(rgb){
 const c=document.createElement('canvas');c.width=c.height=96;
 const g=c.getContext('2d'),gr=g.createRadialGradient(48,48,0,48,48,48);
 for(const [offset,a] of [[0,1],[.09,.78],[.24,.34],[.48,.12],[.72,.035],[1,0]])gr.addColorStop(offset,'rgba('+rgb+','+a+')');
 g.fillStyle=gr;g.fillRect(0,0,96,96);return c
}
const light=glowStamp('145,255,48'), ember=glowStamp('255,114,34');
const backdrop=document.createElement('canvas');
function pin(g,x,y,r,color,a){
 g.fillStyle=color;g.globalAlpha=a;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()
}
function bead(x,y,r,a=1,warm=false){
 const s=r*7.4;
 ctx.globalAlpha=clip(a*.66);
 ctx.drawImage(warm?ember:light,x-s,y-s,s*2,s*2);
 pin(ctx,x,y,r,warm?'#ffab62':theme.pale,clip(a))
}
function stroke(g,x1,y1,x2,y2,color,width,a){
 g.globalAlpha=a;g.lineWidth=width;g.strokeStyle=color;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke()
}
function bake(){
 backdrop.width=canvas.width;backdrop.height=canvas.height;
 const g=backdrop.getContext('2d');g.setTransform(ratio,0,0,ratio,0,0);
 let seed=724361;
 const random=()=>((seed=seed*16807%2147483647)-1)/2147483646;
 const scale=small?.8:1;
 for(let j=0;j<W*.56;j++){
  let x=random()*W,y=random()*H;
  const fade=sin(PI*y/H)*sin(PI*x/W);
  pin(g,x,y,(random()**3*.95+.32)*scale,theme.mint,random()*.47*fade)
 }
 const gap=small?20:28;
 for(let i=-Math.ceil(X/gap);i<=X/gap;i++)for(let j=-4;j<=H/gap;j++){
  const x=X+i*gap,y=centerY+j*gap,a=.33*sin(PI*x/W)*sin(PI*clip(y/H));
  pin(g,x,y,.8,theme.mid,a);
  if(i%4===0&&j%3===0){
   stroke(g,x-3,y,x+3,y,theme.mint,.8,a);
   stroke(g,x,y-3,x,y+3,theme.mint,.8,a)
  }
 }
 motherboard(g)
}
function motherboard(g){
 const s=chip,cy=centerY;
 g.lineJoin='round';
 for(let k=0;k<4;k++){
  const r=s*(.55+.043*k);
  g.strokeStyle=theme.mint;g.globalAlpha=k===0?.6:.25;g.lineWidth=.85;
  g.beginPath();
  if(g.roundRect)g.roundRect(X-r,cy-r,2*r,2*r,s*.126);
  else g.rect(X-r,cy-r,2*r,2*r);
  g.stroke()
 }
 for(let side of [-1,1]){
  for(let i=-6;i<=6;i++){
   const d=i*s*.058;
   for(let f=0;f<2;f++){
    let p=s*.54,q=s*.655;
    stroke(g,X+(f?d:p*side),cy+(f?p*side:d),X+(f?d:q*side),cy+(f?q*side:d),theme.mint,s*.022,.68)
   }
  }
  const n=small?8:15;
  for(let j=0;j<n;j++){
   const u=j/(n-1),b=X+side*(s*.71),y=cy+(u-.5)*s*.91;
   const l=(X-s*.83)*(.12+.8*((j*7)%13)/13),h=(u-.45)*H*.34;
   const k=b+side*l*.61,z=k+side*abs(h),e=z+side*(s*(.12+j%4*.11));
   g.beginPath();g.moveTo(b,y);g.lineTo(k,y);g.lineTo(z,y+h);g.lineTo(e,y+h);
   g.globalAlpha=.23+(.1*(j%3));g.lineWidth=j%3===0?1.1:.65;g.strokeStyle=theme.leaf;g.stroke();
   pin(g,e,y+h,1.8,theme.mid,.58);
   pin(g,e,y+h,.74,theme.green,.85)
  }
 }
}

// Project each card and carry the signal along its own track from the chip.
function circuit(p){
 const a=p.d*step/R,t=a-.10*sin(a*2),sn=sin(t),cs=cos(t);
 p.x=X+sn*R;p.y=H*(.807-.28*(1-cs));
 p.depth=(1+cs)/2;p.alpha=ease((1.7-abs(a))/.42)*(.63+.37*cs);
 const rim=clip(.21*H/R,.13,.43);p.scale=rim+(1-rim)*cs;p.yaw=-sn*24;p.tilt=-sn*6;
 const dx=p.x-X,side=Math.sign(dx)||1;
 const q=sn*chip*.454,startX=X+q,startY=centerY+.55*chip;
 const ystep=H*(.118-.08*abs(sn)),span=abs(dx-q),h=min(span,H*.153);
 const sy=startY+ystep,ex=p.x,ey=sy+h;
 const path=new Path2D();path.moveTo(startX,startY);
 path.lineTo(startX,sy);path.lineTo(startX+side*h,ey);
 path.lineTo(ex,ey);path.lineTo(ex,p.y);
 const power=p.alpha*(.68+.32*cos(a));
 for(let k=-2;k<=2;k++){
  ctx.save();ctx.translate(k*(small?2.4:3.8),k*side*(small?1.7:2.6));
  ctx.lineWidth=k===0?1.25:.76;ctx.strokeStyle=k===0?theme.lime:theme.mid;ctx.globalAlpha=power*(k===0?.72:.33);ctx.stroke(path);
  ctx.restore()
 }
 const len=ystep+h*Math.SQRT2+span-h+p.y-ey;
 const seed=rem(clock*.43+p.id*.382,1);
 const beam=t=>{
  const v=t*len;
  ctx.save();ctx.setLineDash([max(2,min(24,v)),len+100]);ctx.lineDashOffset=-max(0,v-24);
  ctx.lineWidth=2.5;ctx.globalAlpha=power*.95;ctx.strokeStyle=theme.pale;ctx.stroke(path);ctx.restore();
  let bx=startX,by=startY+v;
  if(v>ystep){
   const u=v-ystep,s=min(h,u/Math.SQRT2),run=clip(u-h*Math.SQRT2,0,span-h);
   bx+=side*(s+run);by=sy+s+max(0,u-h*Math.SQRT2-span+h)
  }
  bead(bx,by,2.15,power)
 };
 pin(ctx,ex,ey,2.7,theme.lime,.55*power);
 pin(ctx,ex,ey,1.35,theme.green,power);
 beam(seed);
 if(clock-burst<1)beam(clock-burst)
}
function circuitLights(){
 for(const side of [-1,1])for(let j=0;j<4;j++){
  const left=X+side*chip*.71,y=centerY+(j-1.5)*chip*.175;
  const u=rem(clock*.29+j*.231,1),x=left+side*u*(X-chip*.71);
  stroke(ctx,left,y,X+side*X,y,theme.mid,1,.23);
  stroke(ctx,x,y,x+side*min(14,W*.03),y,theme.mint,1.5,sin(PI*u)*.85);
  bead(x,y,1.55,sin(PI*u),j===2)
 }
}

function render(){
 if(!W||!H)return;
 ctx.globalAlpha=1;ctx.clearRect(0,0,W,H);ctx.drawImage(backdrop,0,0,W,H);
 ctx.lineJoin='round';ctx.lineCap='round';ctx.globalCompositeOperation='lighter';
 const sizeHalf=size/2,spinAngle=clock-burst;
 // Load one additional mark on either side before it comes into view.
 if(front!==wrap(round(spin))||!preloaded){
  nameAt(wrap(round(spin)));
  for(let d=-Math.ceil(limit)-1;d<=Math.ceil(limit)+1;d++){
   const img=models[wrap(front+d)].image;
   if(img.loading!=='eager')img.loading='eager'
  }
  preloaded=true
 }
 circuitLights();
 for(let i=0;i<count;i++){
  const d=near(i-spin),el=cards[i];
  if(abs(d)>=limit){if(!el.hidden)el.hidden=true;continue}
  const p={id:i,d};
  circuit(p);
  if(el.hidden)el.hidden=false;
  el.style.opacity=p.alpha.toFixed(3);
  el.style.zIndex=String(round(100*p.depth));
  el.style.pointerEvents=p.alpha<.22?'none':'auto';
  el.style.transform='translate3d('+(p.x-sizeHalf).toFixed(3)+'px,'+(p.y-sizeHalf).toFixed(3)+'px,0) perspective(600px) rotateY('+p.yaw.toFixed(2)+'deg) rotateZ('+p.tilt.toFixed(2)+'deg) scale('+p.scale.toFixed(5)+')';
 }
 const beat=spinAngle<1?sin(PI*spinAngle):0;
 const drift=reduce.matches?0:sin(clock*1.12)*(small?1.25:2.4);
 const pitch=6-my*7;
 hub.style.transform='translate3d('+(X-chip/2+mx*chip*.04)+'px,'+(centerY-chip/2+my*chip*.036+drift-3)+'px,0) perspective(560px) rotateX('+pitch+'deg) rotateY('+(mx*11)+'deg) scale('+(1+beat*.046)+')';
 if(beat>0){
  ctx.globalAlpha=beat*.49;ctx.strokeStyle=theme.mint;ctx.lineWidth=1.25;
  ctx.beginPath();ctx.ellipse(X,centerY,chip*(.74+spinAngle*1.74),chip*(.46+spinAngle*.83),0,0,TAU);ctx.stroke()
 }
 ctx.globalCompositeOperation='source-over'
}
function canPlay(){
 return visible&&!document.hidden&&!reduce.matches&&!paused&&!grip
}
function schedule(){
 if(!canPlay()){if(raf)cancelAnimationFrame(raf);raf=0;last=0;return}
 if(!raf)raf=requestAnimationFrame(tick)
}
function tick(now){
 raf=0;
 if(!canPlay()){last=0;return}
 const dt=last?clip((now-last)/1000,0,.064):0;last=now;
 clock+=dt;
 mx+=(tx-mx)*(1-Math.exp(-dt*6));my+=(ty-my)*(1-Math.exp(-dt*6));
 if(aim){
  aim.elapsed+=dt;
  const k=clip(aim.elapsed/aim.duration);
  spin=aim.start+aim.dist*(1-(1-k)**3);
  if(k===1)aim=null
 }else{
  vel+=(cruise-vel)*(1-Math.exp(-dt*3.55));
  spin+=dt*vel
 }
 spin=wrap(spin);render();schedule()
}
function seekTo(index){
 const delta=near(index-spin);
 vel=0;
 if(!canPlay()||abs(delta)<.001){spin=wrap(index);aim=null;render();return}
 const dist=clip(delta,-5,5);
 aim={target:index,start:spin+delta-dist,dist,elapsed:0,duration:.28+.07*abs(dist)};schedule()
}
track.addEventListener('pointerdown',e=>{
 if(!step||!e.isPrimary||e.button!==0||grip)return;
 const hit=e.target.closest('.pod');
 grip={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now(),from:spin,speed:0,moved:false,card:hit?Number(hit.dataset.n):null};
 aim=null;track.setPointerCapture(e.pointerId);schedule()
});
track.addEventListener('pointermove',e=>{
 if(!grip){
  if(e.pointerType==='mouse'&&canPlay()){
   const rect=track.getBoundingClientRect();
   tx=(e.clientX-rect.left)/rect.width*2-1;
   ty=(e.clientY-rect.top)/rect.height*2-1
  }
  return
 }
 if(e.pointerId!==grip.id)return;
 const dx=e.clientX-grip.x,dy=e.clientY-grip.y;
 if(!grip.moved&&(abs(dx)<5||abs(dx)<abs(dy)*.9))return;
 grip.moved=true;track.classList.add('grip');
 const next=grip.from-dx/step,t=performance.now();
 grip.speed=.65*grip.speed+.35*(next-spin)*1000/max(10,t-grip.at);
 grip.at=t;spin=next;render()
});
track.addEventListener('pointerleave',()=>{tx=ty=0});
function release(e){
 if(!grip||grip.id!==e.pointerId)return;
 const g=grip;
 grip=null;track.classList.remove('grip');
 vel=e.type==='pointerup'&&performance.now()-g.at<110?clip(g.speed,-6.5,6.5):0;
 spin=wrap(spin);schedule();
 if(e.type==='pointerup'&&!g.moved&&hypot(g.x-e.clientX,g.y-e.clientY)<6){
  if(g.card!==null)seekTo(g.card);
  else if(canPlay())burst=clock
 }
}
for(const kind of ['pointerup','pointercancel','lostpointercapture'])track.addEventListener(kind,release);
track.addEventListener('wheel',e=>{
 if(!step||grip||e.ctrlKey||e.metaKey)return;
 const d=e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX;
 if(!d||(!e.shiftKey&&abs(e.deltaY)>abs(d)))return;
 e.preventDefault();vel=0;aim=null;
 spin=wrap(spin+clip(d*(e.deltaMode===1?18:e.deltaMode===2?step:1)/step,-3,3));render()
},{passive:false});
track.addEventListener('keydown',e=>{
 if(grip)return;
 if(e.key===' '&&!reduce.matches){
  e.preventDefault();
  if(!e.repeat){paused=!paused;describe();schedule()}
  return
 }
 const d={ArrowRight:1,ArrowLeft:-1,ArrowDown:-1,ArrowUp:1,PageUp:-5,PageDown:5}[e.key];
 if(d){e.preventDefault();seekTo((aim?.target??front)+d)}
 if(e.key==='Home'||e.key==='End'){e.preventDefault();seekTo(e.key==='Home'?0:count-1)}
});

// Prepare the first frame just before the section enters view.
describe();
nameAt(wrap(round(spin)));
const prepare=new IntersectionObserver(entries=>{
 if(!entries.some(e=>e.isIntersecting))return;
 prepare.disconnect();
 new ResizeObserver(measure).observe(stage);
 measure();
 const watch=new IntersectionObserver(events=>{
  visible=events[events.length-1].isIntersecting;
  schedule()
 });
 watch.observe(stage)
},{rootMargin:'480px 0px'});
prepare.observe(stage);
// Focus can jump straight to the carousel before the intersection callback.
track.addEventListener('focus',measure,{once:true});
document.addEventListener('visibilitychange',schedule);
reduce.addEventListener('change',()=>{
 mx=my=tx=ty=0;aim=null;burst=-10;describe();render();schedule()
});
})();
