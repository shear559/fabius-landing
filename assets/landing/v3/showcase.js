'use strict';
(()=>{
const $=s=>document.querySelector(s);
const reduce=matchMedia('(prefers-reduced-motion: reduce)');
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const fmt=v=>Math.round(v).toLocaleString('en-US');
const pcFormat=new Intl.NumberFormat('en-US',{minimumFractionDigits:1,maximumFractionDigits:1});
const pct=v=>v>0&&v<.05?'<0.1':v>=99.95&&v<100?'>99.9':v>=1000000?'>999,999':pcFormat.format(v);
const enter=el=>{if(!reduce.matches)el.animate([{opacity:.45,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:335,easing:'cubic-bezier(.18,.74,.19,1)'})};

// Snapshot of 6a8728f. Each count covers the ordered, joined runner blocks, o200k_base.
const scenarios={
 review:['Review the mobile layout.', 'Parcus and Decor',2,3581],
 fix:['Fix the mobile layout.', 'Parcus, Decor and Disciplina',3,5116],
 page:['Fix the signup page layout and copy.', 'Parcus, Decor, Mercatus and Disciplina',4,6728]
};
const allContracts=27417,card=$('#comparison'),modeButtons=[...document.querySelectorAll('#examples button')];
const before=$('#baseline'),after=$('#routed'),note=$('#fieldnote'),neutralNote=note.textContent;
const comparison={a:allContracts,b:scenarios.fix[3],animation:0};
let which='fix',hasEntered=false;
// Cumulative instruction counts for identical loads. No requests go to a provider.
const trend=$('#trend'),axes=$('#guides'),number=$('#quantity'),equation=$('#equation');
let loads=10,chartWidth=0,chartHeight=0,origin=0,dx=0,maxValue=0;
function attrs(node,obj){for(const [k,v] of Object.entries(obj))node.setAttribute(k,v)}
function axis(tag,props,s){
 const node=document.createElementNS('http://www.w3.org/2000/svg',tag);attrs(node,props);if(s!=null)node.textContent=s;axes.append(node)
}
function short(v){
 if(v<1000)return String(Number(v.toFixed(1)));
 const [size,suffix]=v>=1e9?[1e9,'B']:v>=1e6?[1e6,'M']:[1e3,'k'];
 return +(v/size).toFixed(1)+suffix
}
function chart(){
 const {a,b}=comparison;
 const valid=a>0;
 trend.parentNode.classList.toggle('missing',!valid);
 trend.setAttribute('aria-disabled',String(!valid));
 trend.tabIndex=valid?0:-1;
 if(!valid){
  equation.textContent='';
  trend.setAttribute('aria-valuetext','No counts entered');
  return;
 }
 const w=trend.clientWidth,h=trend.clientHeight;
 if(!w||!h)return;
 const top=10,base=h-25,raw=Math.max(1,a,b)*10;
 const ten=10**Math.floor(Math.log10(raw));
 const limit=Math.ceil(raw/(ten*.25))*ten*.25;
 const y=v=>base-(base-top)*v/limit;
 if(w!==chartWidth||h!==chartHeight||limit!==maxValue){
  maxValue=limit;chartWidth=w;chartHeight=h;
  origin=w<350?53:58;dx=(w-origin-10)/10;axes.replaceChildren();
  for(const i of [0,.5,1]){
   const yy=y(limit*i);
   axis('line',{x1:origin,x2:w-10,y1:yy,y2:yy,stroke:'#dce2dc','stroke-dasharray':i?'3 4':'none'});
   axis('text',{x:origin-9,y:yy+4,'text-anchor':'end'},short(limit*i))
  }
  for(let i=0;i<=10;i+=w<450?2:1)axis('text',{x:origin+dx*i,y:h-5,'text-anchor':'middle'},i)
 }
 const start='M'+origin+' '+base,finish=v=>' L'+(w-10)+' '+y(v*10);
 attrs($('#upper'),{d:start+finish(a)});attrs($('#lower'),{d:start+finish(b)});
 attrs($('#area'),{d:start+finish(a)+finish(b)+'Z',fill:b>a?'#fce4d1':'url(#wash)'});
 const x=origin+dx*loads;
 attrs($('#cross'),{x1:x,x2:x,y1:top,y2:base});
 attrs($('#atBase'),{cx:x,cy:y(a*loads)});attrs($('#atRoute'),{cx:x,cy:y(b*loads)});
 const delta=(a-b)*loads,word=delta>0?'fewer':delta<0?'more':'difference in';
 number.textContent=loads+(loads===1?' load':' loads');
 equation.textContent=loads+' × ('+fmt(a)+' − '+fmt(b)+') = '+(delta<0?'−':'')+fmt(Math.abs(delta));
 attrs(trend,{'aria-valuenow':loads,'aria-valuetext':number.textContent+', '+fmt(a*loads)+' baseline, '+fmt(b*loads)+' routed, '+fmt(Math.abs(delta))+' '+word+' tokens'})
}
function setLoads(n){if(!comparison.a)return;loads=clamp(Math.round(n),1,10);chart()}
function locate(e){if(dx>0)setLoads((e.clientX-trend.getBoundingClientRect().left-origin)/dx)}
trend.addEventListener('pointerdown',e=>{if(!e.isPrimary)return;trend.setPointerCapture(e.pointerId);locate(e)});
trend.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'||trend.hasPointerCapture(e.pointerId))locate(e)});
trend.addEventListener('keydown',e=>{
 const n={ArrowLeft:loads-1,ArrowRight:loads+1,ArrowUp:loads+1,ArrowDown:loads-1,Home:1,End:10}[e.key];
 if(n!==undefined){e.preventDefault();setLoads(n)}
});
new ResizeObserver(chart).observe(trend);

function plot(a,b){
 const scale=Math.max(a,b,1),gap=a-b;
 const percentage=pct(100*Math.abs(gap)/Math.max(1,a));
 $('#pc').textContent=percentage;$('.amount').classList.toggle('long',percentage.length>5);
 $('#allCount').textContent=fmt(a);$('#partCount').textContent=fmt(b);
 $('#fullbar').style.transform='scaleX('+a/scale+')';
 $('#partbar').style.transform='scaleX('+b/scale+')';
 card.classList.toggle('increase',gap<0);
 const unit='token';
 $('#delta').textContent=gap===0?'Same token count':fmt(Math.abs(gap))+(gap>0?' fewer ':' more ')+unit+(Math.abs(gap)===1?'':'s')+' per load';
 comparison.a=a;comparison.b=b;chart();
}
function update(a,b,n,animate=true){
 cancelAnimationFrame(comparison.animation);
 const manual=which==='input',d=a-b;
 $('#allTitle').textContent=manual?'Baseline':'All 14';
 $('#partTitle').textContent=manual?'Routed':n+' selected';
 $('#scope').textContent=manual?'Based on your counts. No usage data is sent.':'Instruction tokens only. Actual session usage varies.';
 card.classList.toggle('incomplete',a==null);
 if(a==null){
  plot(0,0);$('#pc').textContent='—';$('#allCount').textContent=$('#partCount').textContent='—';
  $('#delta').textContent='Enter both counts to compare.';$('#resultread').textContent='';$('#math').textContent='Subtract the routed count from the baseline and divide the difference by the baseline to get the percentage.';return
 }
 const percent=pct(100*Math.abs(d)/a);
 const direction=d>0?'fewer':d<0?'more':'difference in';
 const msg=fmt(Math.abs(d))+' '+direction+' tokens ('+percent+'%).';
 $('#resultread').textContent=d===0?'No difference in token count.':msg;
 $('#math').textContent=fmt(a)+' − '+fmt(b)+' = '+(d<0?'−':'')+fmt(Math.abs(d))+'. '+(d===0?'The counts are equal.':fmt(Math.abs(d))+' ÷ '+fmt(a)+' × 100 ≈ '+percent+'% '+(d>0?'fewer.':'more.'));
 if(!animate||reduce.matches||!comparison.a){plot(a,b);return}
 const start=performance.now(),fromA=comparison.a,fromB=comparison.b;
 const run=t=>{
   const progress=clamp((t-start)/560,0,1),e=1-(1-progress)**4;
   plot(Math.round(fromA+(a-fromA)*e),Math.round(fromB+(b-fromB)*e));
   if(progress<1)comparison.animation=requestAnimationFrame(run)
 };
 comparison.animation=requestAnimationFrame(run);
}
function parse(s){
 s=s.trim();if(!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(s))return NaN;
 return Number(s.replaceAll(',',''))
}
function counts(){
 if(which!=='input')return;
 const a=parse(before.value),b=parse(after.value);
 let bad=false;
 for(const [field,val,min]of [[before,a,1],[after,b,0]]){
   const invalid=field.value.trim()!==''&&(!Number.isSafeInteger(val)||val<min||val>999999999);
   field.setAttribute('aria-invalid',invalid);field.setAttribute('aria-describedby','fieldnote');bad=bad||invalid
 }
 note.classList.toggle('invalid',bad);
 note.textContent=bad?'Use whole numbers up to 999,999,999. The baseline must be above zero.':neutralNote;
 if(bad||!Number.isFinite(a+b))update(null,null,0,false);else update(a,b,0,false);
}
for(const field of [before,after])field.addEventListener('input',counts);
function example(key,user=true){
 which=key;const custom=key==='input';
 modeButtons.forEach(b=>b.setAttribute('aria-pressed',b.dataset.example===key));
 $('#task').hidden=custom;$('#own').hidden=!custom;
 if(custom){counts();before.focus({preventScroll:true});return}
 const [prompt,skills,n,tokens]=scenarios[key];
 $('#request').textContent=prompt;$('#skillset').textContent=skills;
 if(user)enter($('#task'));
 update(allContracts,tokens,n,user);
}
modeButtons.forEach(b=>b.onclick=()=>{hasEntered=true;example(b.dataset.example)});
example('fix',false);
const intro=new IntersectionObserver(es=>{
 if(!es[0].isIntersecting)return;
 intro.disconnect();if(reduce.matches||hasEntered)return;
 comparison.b=allContracts;update(allContracts,scenarios.fix[3],3);
},{threshold:.24});
intro.observe(card);

// Continuous position around a finite set. Only the visible arc is projected.
const entries=[...document.querySelectorAll('#directory .entry')];
const key=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}0-9]/gu,'');
const models=entries.map(el=>{
 const family=el.querySelector('b').textContent,provider=el.querySelector('small').textContent;
 return {family,provider,searchKey:key(family+' '+provider)+' '+key(provider+' '+family)}
});
const N=models.length,wrap=i=>(i%N+N)%N,offset=d=>wrap(d+N/2)-N/2;
const wheel=$('#wheel'),arc=$('#arc'),svg=$('#filaments'),name=$('#family'),provider=$('#provider');
const pods=entries.map((b,i)=>{
 const el=document.createElement('span');el.className='pod';el.dataset.n=i;el.setAttribute('aria-hidden','true');
 el.title=models[i].family+' · '+models[i].provider;
 el.append(b.querySelector('.glyph').cloneNode(true));wheel.append(el);return el
});
const requested=key(new URLSearchParams(location.search).get('model')||'');
const initial=models.findIndex(m=>key(m.family)===requested);
let pos=initial<0?Number(wheel.getAttribute('aria-valuenow'))-1:initial,selected=-1,aim=pos,move=0,grip=null,unit=105,width,height,cx,cy,size,spread,dive,maxStep,entered=false;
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
 if(selected!==-1){pods[selected].classList.remove('focus');entries[selected].setAttribute('aria-pressed',false)}
 selected=i;const model=models[i];
 pods[i].classList.add('focus');entries[i].setAttribute('aria-pressed',true);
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
function flash(){
 if(reduce.matches)return;
 for(const anim of pulse.getAnimations())anim.cancel();
 const len=signal.getTotalLength();
 for(const v of [-3,2,-1,4])transmit(strings[wrap(selected+v)],Math.abs(v)*88);
 $('#sourcechip').animate([{transform:'translate(-50%,-50%) scale(.92)'},{transform:'translate(-50%,-50%) scale(1.045)'},{transform:'translate(-50%,-50%) scale(1)'}],{duration:530,easing:'ease-out'});
 signal.animate([{strokeDasharray:'1',strokeDashoffset:1},{strokeDasharray:'1',strokeDashoffset:0}],{duration:440,easing:'ease-out'});
 const path=[];
 for(let i=0;i<=20;i++){let p=signal.getPointAtLength(len*i/20);path.push({transform:'translate('+p.x+'px,'+p.y+'px)',opacity:Math.sin(Math.PI*i/20)})}
 pulse.setAttribute('cx',0);pulse.setAttribute('cy',0);
 pulse.animate(path,{duration:800,easing:'cubic-bezier(.3,0,.15,1)',fill:'forwards'});
 enter($('.model-meta'))
}
function spin(next,opening=false){
 clearTimeout(settled);illuminate(-1);cancelAnimationFrame(move);aim=next;
 const from=pos,dist=next-pos,start=performance.now();
 const duration=opening?1250:Math.min(790,320+Math.abs(dist)*44);
 function finish(){move=0;pos=aim=wrap(next);draw();flash()}
 if(reduce.matches||Math.abs(dist)<.003){finish();return}
 function step(t){
  let p=clamp((t-start)/duration,0,1);
  if(p>=1){finish();return}
  pos=from+dist*(1-(1-p)**3.45);draw();move=requestAnimationFrame(step)
 }
 move=requestAnimationFrame(step)
}
function select(i){
 const d=offset(i-pos);
 // Bound travel on a long directory jump without changing the rotation direction.
 const target=pos+d;
 if(Math.abs(d)>5)pos=target-Math.sign(d)*2.35;
 spin(target)
}
const by=d=>spin(Math.round(aim)+d);
let settled;
wheel.addEventListener('wheel',e=>{
 if(grip||e.ctrlKey||e.metaKey)return;
 const travel=e.shiftKey&&!e.deltaX?e.deltaY:e.deltaX;
 if(!travel||(!e.shiftKey&&Math.abs(e.deltaY)>Math.abs(travel)))return;
 e.preventDefault();
 clearTimeout(settled);cancelAnimationFrame(move);move=0;illuminate(-1);
 pos+=clamp(travel*(e.deltaMode===1?18:e.deltaMode===2?unit:1)/unit,-3,3);
 aim=pos;draw();settled=setTimeout(()=>spin(Math.round(pos)),125)
},{passive:false});
wheel.onkeydown=e=>{
 const d={ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1,PageDown:5,PageUp:-5}[e.key];
 if(d){e.preventDefault();by(d)}
 if(e.key==='Home'||e.key==='End'){e.preventDefault();select(e.key==='Home'?0:N-1)}
};
wheel.onpointerdown=e=>{
 if(e.button!==0||!e.isPrimary||grip)return;
 cancelAnimationFrame(move);illuminate(-1);
 clearTimeout(settled);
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
const observe=new IntersectionObserver(es=>{
 if(!es[0].isIntersecting||entered)return;
 entered=true;observe.disconnect();
 if(!reduce.matches&&!grip&&!move)flash()
},{threshold:.42});
observe.observe(arc);
// Visual rotation keeps similar marks apart. The directory follows name order.
const collator=new Intl.Collator('en',{numeric:true,sensitivity:'base'});
$('#directory').append(...entries.slice().sort((a,b)=>collator.compare(a.querySelector('b').textContent,b.querySelector('b').textContent)));
const library=$('#library'),search=$('#filter'),toggle=$('#viewall');
toggle.onclick=()=>{
 const on=library.hidden;library.hidden=!on;toggle.setAttribute('aria-expanded',on);toggle.textContent=on?'Close directory':'Browse models';
 if(on){
  if(!matchMedia('(pointer:coarse)').matches)search.focus({preventScroll:true});
  $('.catalog-title').scrollIntoView({block:'start',behavior:reduce.matches?'instant':'smooth'})
 }
};
search.addEventListener('input',()=>{
 const q=key(search.value.trim());let n=0;
 entries.forEach((b,i)=>{b.hidden=!models[i].searchKey.includes(q);if(!b.hidden)n++});
 $('#empty').hidden=n>0
});
entries.forEach((b,i)=>{
 b.setAttribute('aria-pressed',String(i===selected));
 b.onclick=()=>{select(i);wheel.focus({preventScroll:true});$('#modelstage').scrollIntoView({block:'center',behavior:reduce.matches?'instant':'smooth'})}
});
})();
