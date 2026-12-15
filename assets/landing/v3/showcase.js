'use strict';
(()=>{
const $=s=>document.querySelector(s);
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));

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
let pos=initial<0?Math.max(0,models.findIndex(m=>m.family===wheel.dataset.initial)):initial,front=-1,grip=null,unit=105,width,height,cx,cy,size,spread,dive,maxStep;
const NS='http://www.w3.org/2000/svg';
function shape(tag,attrs,parent=svg){
 const e=document.createElementNS(NS,tag);
 for(const [k,v]of Object.entries(attrs))e.setAttribute(k,v);
 parent.append(e);return e
}
const layers=['ambient','links'].map(c=>shape('g',{'class':c,fill:'none'}));
const strings=pods.map(()=>shape('path',{stroke:'#85af69','stroke-width':1},layers[1]));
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
 spread=width*.46;dive=height*(compact?.43:.54);
 maxStep=Math.min(N/2,(compact?1.88:1.65)*spread/unit);
 layers[0].replaceChildren();
 for(let side of [-1,1])for(let i=0;i<12;i++){
   const [x,y]=coords(side*(i/11*.75+.23)*maxStep);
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

function caption(i){
 if(front===i)return;
 front=i;
 const model=models[i];
 name.textContent=model.family;name.classList.toggle('compact',model.family.length>14);provider.textContent=model.provider;
 wheel.setAttribute('aria-valuenow',String(i+1));wheel.setAttribute('aria-valuetext',model.family+' by '+model.provider)
}
function draw(){
 caption(wrap(Math.round(pos)));
 // A flatter ellipse needs smaller cards at its ends to keep the marks apart.
 const rim=clamp(.82*dive/spread,.21,.48);
 for(let i=0;i<N;i++){
   const d=offset(i-pos),m=Math.abs(d),pod=pods[i],line=strings[i];
   if(m>=maxStep){if(!pod.hidden){pod.hidden=true;line.style.display='none'}continue}
   if(pod.hidden){pod.hidden=false;line.style.display=''}
   const [x,y,angle]=coords(d),depth=Math.cos(angle);
   const scale=rim+(1-rim)*depth;
   const alpha=clamp((maxStep-m)/1.1,0,1)*(.53+.47*depth);
   pod.style.transform='translate3d('+(x-size/2)+'px,'+(y-size/2)+'px,0) perspective(640px) rotateY('+(-angle*25)+'deg) rotateZ('+(-angle*7)+'deg) scale('+scale+')';
   pod.style.opacity=alpha;pod.style.zIndex=String(Math.round(100*depth));
   line.setAttribute('d',link(x,y));line.setAttribute('opacity',.3*alpha)
 }
}

// The phase advances in logo spacings per second, including across the wrap.
const cruise=.44;
let inView=false,paused=false,frame=0,last=0,speed=cruise,seek=null;
function running(){
 return inView&&!document.hidden&&!reduce.matches&&!paused&&!grip&&N>1
}
function sync(){
 if(!running()){
  cancelAnimationFrame(frame);frame=0;last=0;
  return
 }
 if(!frame)frame=requestAnimationFrame(tick)
}
function tick(now){
 frame=0;
 if(!running()){last=0;return}
 const dt=last?clamp((now-last)/1000,0,.064):0;
 last=now;
 if(seek){
  // Only explicit taps and key presses aim for a particular model.
  seek.elapsed+=dt;
  const t=Math.min(1,seek.elapsed/seek.duration);
  pos=seek.from+seek.distance*(1-(1-t)**3);
  if(t===1)seek=null
 }else{
  speed+=(cruise-speed)*(1-Math.exp(-4.5*dt));
  pos+=speed*dt
 }
 pos=wrap(pos);draw();frame=requestAnimationFrame(tick)
}
function goTo(index){
 const distance=offset(index-pos);
 speed=0;
 if(!running()||Math.abs(distance)<.001){
  seek=null;pos=wrap(index);draw();return
 }
 const travel=clamp(distance,-5,5);
 seek={from:pos+distance-travel,distance:travel,target:index,elapsed:0,duration:.26+.055*Math.abs(travel)};
 sync()
}
wheel.addEventListener('wheel',e=>{
 if(grip||e.ctrlKey||e.metaKey)return;
 const travel=e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX;
 if(!travel||(!e.shiftKey&&Math.abs(e.deltaY)>Math.abs(travel)))return;
 e.preventDefault();seek=null;speed=0;
 pos=wrap(pos+clamp(travel*(e.deltaMode===1?18:e.deltaMode===2?unit:1)/unit,-3,3));
 draw()
},{passive:false});
wheel.onkeydown=e=>{
 if(grip)return;
 if(e.key===' '&&!reduce.matches){
  e.preventDefault();
  if(!e.repeat){paused=!paused;describe();sync()}
  return
 }
 const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1,PageDown:5,PageUp:-5}[e.key];
 if(d){e.preventDefault();goTo((seek?.target??front)+d)}
 if(e.key==='Home'||e.key==='End'){e.preventDefault();goTo(e.key==='Home'?0:N-1)}
};
wheel.onpointerdown=e=>{
 if(e.button!==0||!e.isPrimary||grip)return;
 seek=null;
 grip={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now(),p:pos,hit:e.target.closest('.pod'),velocity:0,moved:false};
 sync();wheel.setPointerCapture(e.pointerId)
};
wheel.onpointermove=e=>{
 if(!grip||grip.id!==e.pointerId)return;
 const dx=e.clientX-grip.x,dy=e.clientY-grip.y;
 if(!grip.moved&&(Math.abs(dx)<5||Math.abs(dx)<Math.abs(dy)*.9))return;
 grip.moved=true;wheel.classList.add('grip');
 const next=grip.p-dx/unit,t=performance.now();
 grip.velocity=.6*grip.velocity+.4*(next-pos)*1000/Math.max(10,t-grip.t);
 grip.t=t;pos=next;draw()
};
function release(e){
 if(!grip||grip.id!==e.pointerId)return;
 const g=grip;grip=null;wheel.classList.remove('grip');
 pos=wrap(pos);
 speed=e.type==='pointerup'&&performance.now()-g.t<110?clamp(g.velocity,-5,5):0;
 sync();
 if(e.type==='pointerup'&&!g.moved&&g.hit&&Math.hypot(e.clientX-g.x,e.clientY-g.y)<6)goTo(+g.hit.dataset.n)
}
for(const k of ['pointerup','pointercancel','lostpointercapture'])wheel.addEventListener(k,release);
new ResizeObserver(measure).observe(arc);
measure();
describe();
const observe=new IntersectionObserver(entries=>{
 const current=entries[entries.length-1];
 inView=current.isIntersecting&&current.intersectionRatio>=.15;
 sync()
},{threshold:.15});
observe.observe(arc);
document.addEventListener('visibilitychange',sync);
reduce.addEventListener('change',()=>{seek=null;describe();sync()});
})();
