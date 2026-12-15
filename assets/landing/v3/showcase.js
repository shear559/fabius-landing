'use strict';
(()=>{
const $=s=>document.querySelector(s);
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const enter=el=>{if(!reduce.matches)el.animate([{opacity:.45,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:335,easing:'cubic-bezier(.18,.74,.19,1)'})};

// Continuous position around a finite set. Only the visible arc is projected.
const pods=[...document.querySelectorAll('#wheel .pod')];
const key=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}0-9]/gu,'');
const models=pods.map((el,i)=>{
 const family=el.querySelector('b').textContent,provider=el.querySelector('small').textContent;
 el.dataset.n=i;el.setAttribute('aria-hidden','true');el.title=family+' · '+provider;
 return {family,provider}
});
const N=models.length,wrap=i=>(i%N+N)%N,offset=d=>wrap(d+N/2)-N/2;
const wheel=$('#wheel'),arc=$('#arc'),svg=$('#filaments'),name=$('#family'),provider=$('#provider');
wheel.setAttribute('role','slider');
wheel.setAttribute('aria-valuemin','1');wheel.setAttribute('aria-valuemax',String(N));
wheel.setAttribute('aria-describedby','gesture');
function describe(){
 const manual='Use the arrow keys or drag horizontally to change the model.';
 $('#gesture').textContent=reduce.matches?manual:manual+' Press Space to '+(paused?'resume':'pause')+' automatic rotation.';
}
$('#modelstage').classList.add('ready');
const requested=key(new URLSearchParams(location.search).get('model')||'');
const initial=models.findIndex(m=>key(m.family)===requested);
let pos=initial<0?Math.max(0,models.findIndex(m=>m.family===wheel.dataset.initial)):initial,selected=-1,aim=pos,move=0,grip=null,unit=105,width,height,cx,cy,size,spread,dive,maxStep;
const NS='http://www.w3.org/2000/svg';
function shape(tag,attrs,parent=svg){
 const e=document.createElementNS(NS,tag);
 for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);
 parent.append(e);return e
}
const layers=['ambient','links','light'].map(c=>shape('g',{'class':c,fill:'none'}));
const strings=pods.map(()=>shape('path',{stroke:'#85af69','stroke-width':1},layers[1]));
const signal=shape('path',{stroke:'#adf452','stroke-width':2.3,pathLength:1},layers[2]);
const pulse=shape('circle',{fill:'#d6ff9a',r:4.2},layers[2]);
function coords(d){
 const a=d*unit/spread;
 return [cx+spread*Math.sin(a),cy-dive*(1-Math.cos(a)),a]
}
function link(x,y,k=0){
 const dy=y-height*.25;
 return 'M'+cx+' '+height*.25+' C'+(cx+(x-cx)*.52)+' '+(height*.23+k)+' '+(x+k*.8)+' '+(y-dy*.63-k)+' '+x+' '+y
}
function measure(){
 width=arc.clientWidth;height=arc.clientHeight;if(!width||!height)return;
 const compact=width<720;
 size=pods[0].offsetWidth||parseFloat(getComputedStyle(pods[0]).width);
 unit=Math.max(size*1.35,Math.min(width/(compact?4.42:10.55),size*1.85));
 cx=width/2;cy=height-size*.71-12;
 spread=width*.615;dive=height*(compact?.57:.70);maxStep=Math.min(15,1.09*spread/unit);
 layers[0].replaceChildren();
 for(let side of [-1,1])for(let i=0;i<12;i++){
   const [x,y]=coords(side*(i/11*.95+.25)*maxStep);
   const path=shape('path',{d:link(x,y,Math.sin(i*9.7)*37),stroke:'#7eb45d','stroke-opacity':.12+(i%3)*.043,'stroke-width':.85},layers[0]);
   const dot=path.getPointAtLength(path.getTotalLength()*(.37+.48*((i*13)%7)/7));
   shape('circle',{cx:dot.x,cy:dot.y,r:i%3?1.5:2.3,fill:'#8caa72',opacity:.58},layers[0])
 }
 for(let k=0;k<3;k++){
   const y=cy+(k-1)*10;
   shape('path',{d:'M'+(cx-spread)+' '+(y-dive)+' A'+spread+' '+dive+' 0 0 0 '+(cx+spread)+' '+(y-dive),stroke:'#a3c589','stroke-opacity':k===1?.34:.13,'stroke-width':k===1?1.1:.85,'stroke-dasharray':k===0?'2 5':'none'},layers[0])
 }
 draw();
}
function highlight(i){
 if(selected===i)return;
 if(selected!==-1)pods[selected].classList.remove('focus');
 selected=i;const model=models[i];
 pods[i].classList.add('focus');
 name.textContent=model.family;name.classList.toggle('compact',model.family.length>14);provider.textContent=model.provider;
 wheel.setAttribute('aria-valuenow',String(i+1));wheel.setAttribute('aria-valuetext',model.family+' by '+model.provider)
}
function draw(){
 const center=wrap(Math.round(pos));highlight(center);
 for(let i=0;i<N;i++){
   const d=offset(i-pos),m=Math.abs(d),pod=pods[i],line=strings[i];
   if(m>=maxStep){if(!pod.hidden){pod.hidden=true;line.style.display='none'}continue}
   if(pod.hidden){pod.hidden=false;line.style.display=''}
   const [x,y,angle]=coords(d);
   const focus=Math.exp(-3*m*m),depth=Math.cos(angle);
   const scale=.56+.24*depth+.2*focus;
   const alpha=clamp((maxStep-m)/.54,0,1)*(.55+.45*depth);
   pod.style.transform='translate3d('+(x-size/2)+'px,'+(y-size/2)+'px,0) perspective(640px) rotateY('+(-angle*23)+'deg) rotateZ('+(-angle*8)+'deg) scale('+scale+')';
   pod.style.opacity=alpha;pod.style.zIndex=String(Math.round(100*depth));
   line.setAttribute('d',link(x,y));line.setAttribute('opacity',.46*alpha);
   if(i===center){signal.setAttribute('d',link(x,y));pulse.setAttribute('cx',cx+(x-cx)*.64);pulse.setAttribute('cy',height*.25+(y-height*.25)*.3)}
 }
}
let over=-1;
function illuminate(i){
 if(i===over)return;
 if(over>=0)strings[over].classList.remove('litline');
 over=i;
 if(i>=0)strings[i].classList.add('litline');
 $('#sourcechip').classList.toggle('receiving',i>=0);
}
wheel.addEventListener('pointerleave',()=>illuminate(-1));
function transmit(line,delay){
 if(reduce.matches||line.style.display==='none')return;
 const len=line.getTotalLength();if(!len)return;
 const dot=shape('circle',{r:2.6,fill:'#b6fa6c',opacity:0},layers[2]);
 const path=[];
 for(let i=0;i<=24;i++){
  const p=line.getPointAtLength(len*i/24);
  path.push({transform:'translate('+p.x+'px,'+p.y+'px)',opacity:Math.sin(Math.PI*i/24)})
 }
 const glow=dot.animate(path,{delay,duration:1100,easing:'ease-in-out'});glow.onfinish=glow.oncancel=()=>dot.remove()
}
function flash(quiet=false){
 if(reduce.matches)return;
 for(const anim of pulse.getAnimations())anim.cancel();
 const len=signal.getTotalLength();
 if(!quiet)for(const v of [-3,2,-1,4])transmit(strings[wrap(selected+v)],Math.abs(v)*88);
 if(!quiet)$('#sourcechip').animate([{transform:'translate(-50%,-50%) scale(.92)'},{transform:'translate(-50%,-50%) scale(1.045)'},{transform:'translate(-50%,-50%) scale(1)'}],{duration:530,easing:'ease-out'});
 if(!quiet)signal.animate([{strokeDasharray:'1',strokeDashoffset:1},{strokeDasharray:'1',strokeDashoffset:0}],{duration:440,easing:'ease-out'});
 const path=[];
 for(let i=0;i<=20;i++){let p=signal.getPointAtLength(len*i/20);path.push({transform:'translate('+p.x+'px,'+p.y+'px)',opacity:Math.sin(Math.PI*i/20)})}
 pulse.setAttribute('cx',0);pulse.setAttribute('cy',0);
 pulse.animate(path,{duration:800,easing:'cubic-bezier(.3,0,.15,1)',fill:'forwards'});
 if(!quiet)enter($('.model-meta'))
}
// Chain a single step from the last settled model. Never catch up after a hidden tab.
const dwell=1750, travelTime=750, afterInput=3200;
let inView=false, paused=false, automatic=false, advance=0, settled=0;
function allowed(){
 return inView&&!document.hidden&&!reduce.matches&&!paused&&!grip&&!settled&&N>1
}
function schedule(delay=dwell){
 clearTimeout(advance);
 if(!allowed()||move)return;
 advance=setTimeout(()=>{
  if(allowed()&&!move)spin(Math.round(pos)+1,true)
 },delay)
}
function interrupt(){
 clearTimeout(advance);clearTimeout(settled);settled=0;
 cancelAnimationFrame(move);move=0;automatic=false;
 illuminate(-1)
}
function sync(){
 if(automatic&&!allowed()){
  interrupt();pos=aim=wrap(Math.round(pos));draw()
 }
 schedule()
}
function spin(next,auto=false){
 interrupt();aim=next;automatic=auto;
 const from=pos,dist=next-pos,start=performance.now();
 const duration=auto?travelTime:Math.min(790,320+Math.abs(dist)*44);
 function finish(){
  move=0;automatic=false;pos=aim=wrap(next);draw();
  if(inView&&!document.hidden)flash(auto);
  schedule(auto?dwell:afterInput)
 }
 if(reduce.matches||Math.abs(dist)<.003){finish();return}
 function step(t){
  let p=clamp((t-start)/duration,0,1);
  if(p>=1){finish();return}
  const eased=auto?p*p*p*(10+p*(-15+6*p)):1-(1-p)**3.45;
  pos=from+dist*eased;draw();move=requestAnimationFrame(step)
 }
 move=requestAnimationFrame(step)
}
function select(i){
 const d=offset(i-pos);
 // Bound travel on a long keyboard jump without changing the rotation direction.
 const target=pos+d;
 if(Math.abs(d)>5)pos=target-Math.sign(d)*2.35;
 spin(target)
}
const by=d=>spin(Math.round(aim)+d);
wheel.addEventListener('wheel',e=>{
 if(grip||e.ctrlKey||e.metaKey)return;
 const travel=e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX;
 if(!travel||(!e.shiftKey&&Math.abs(e.deltaY)>Math.abs(travel)))return;
 e.preventDefault();
 interrupt();
 pos+=clamp(travel*(e.deltaMode===1?18:e.deltaMode===2?unit:1)/unit,-3,3);
 aim=pos;draw();settled=setTimeout(()=>spin(Math.round(pos)),125)
},{passive:false});
wheel.onkeydown=e=>{
 if(grip)return;
 if(e.key===' '&&!reduce.matches){
  e.preventDefault();
  if(!e.repeat){paused=!paused;describe();sync()}
  return
 }
 const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1,PageDown:5,PageUp:-5}[e.key];
 if(d){e.preventDefault();by(d)}
 if(e.key==='Home'||e.key==='End'){e.preventDefault();select(e.key==='Home'?0:N-1)}
};
wheel.onpointerdown=e=>{
 if(e.button!==0||!e.isPrimary||grip)return;
 interrupt();
 grip={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),p:pos,hit:e.target.closest('.pod'),velocity:0,moved:false};
 wheel.setPointerCapture(e.pointerId)
};
wheel.onpointermove=e=>{
 if(!grip&&e.pointerType==='mouse'&&!move){
   const pod=e.target.closest('.pod');illuminate(pod?Number(pod.dataset.n):-1)
 }
 if(!grip||grip.id!==e.pointerId)return;
 const dx=e.clientX-grip.x,dy=e.clientY-grip.y;
 if(!grip.moved&&(Math.abs(dx)<5||Math.abs(dx)<Math.abs(dy)*.9))return;
 grip.moved=true;wheel.classList.add('grip');
 const next=grip.p-dx/unit,t=performance.now();
 grip.velocity=.6*grip.velocity+.4*(next-pos)/Math.max(10,t-grip.t);grip.t=t;pos=next;draw()
};
function release(e){
 if(!grip||grip.id!==e.pointerId)return;
 const g=grip;grip=null;wheel.classList.remove('grip');
 if(e.type==='pointerup'&&!g.moved&&g.hit&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<6){select(+g.hit.dataset.n);return}
 const carry=e.type==='pointerup'&&performance.now()-g.t<110?clamp(g.velocity*150,-3,3):0;
 spin(Math.round(pos+carry))
}
for(const k of ['pointerup','pointercancel','lostpointercapture'])wheel.addEventListener(k,release);
new ResizeObserver(measure).observe(arc);
measure();
describe();
const observe=new IntersectionObserver(entries=>{
 const current=entries[entries.length-1];
 const visible=current.isIntersecting&&current.intersectionRatio>=.42;
 if(inView===visible)return;
 inView=visible;
 if(visible&&!document.hidden&&!grip&&!move&&!settled)flash();
 sync()
},{threshold:.42});
observe.observe(arc);
document.addEventListener('visibilitychange',sync);
reduce.addEventListener('change',()=>{describe();sync()});
})();
