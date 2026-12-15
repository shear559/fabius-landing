'use strict';
(()=>{
const $=(s,el=document)=>el.querySelector(s), $$=(s,el=document)=>Array.from(el.querySelectorAll(s));
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const menu=$('#menu'),mobile=$('#mobilemenu'),header=$('header');
function openNav(state){
  menu.setAttribute('aria-expanded',String(state));
  menu.setAttribute('aria-label',state?'Close menu':'Open menu');
  mobile.hidden=!state;
}
menu.onclick=()=>openNav(mobile.hidden);
document.addEventListener('click',e=>{
 if(!mobile.hidden&&(!header.contains(e.target)||e.target.closest('a')))openNav(false);
});
document.addEventListener('focusin',e=>{if(!mobile.hidden&&!header.contains(e.target))openNav(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!mobile.hidden){openNav(false);menu.focus()}});
matchMedia('(min-width:1024px)').addEventListener('change',()=>openNav(false));
const areas=$$('.nav>nav a').map(a=>[a,$(a.hash)]);
let activeTick=false;
function observeScroll(){
 if(activeTick)return;
 activeTick=true;
 requestAnimationFrame(()=>{
  activeTick=false;
  for(const [el,section] of areas){
   const r=section.getBoundingClientRect(),on=r.top<=innerHeight*.4&&r.bottom>innerHeight*.4;
   el.classList.toggle('active',on);
   if(on)el.setAttribute('aria-current','location');else el.removeAttribute('aria-current');
  }
 })
}
window.addEventListener('scroll',observeScroll,{passive:true});observeScroll();
function activate(tab,focus=false){
 const group=tab.closest('[role=tablist]');
 for(const button of $$('[role=tab]',group)){
  const chosen=button===tab;
  button.setAttribute('aria-selected',chosen);button.tabIndex=chosen?0:-1;
  document.getElementById(button.getAttribute('aria-controls')).hidden=!chosen;
 }
 if(focus)tab.focus({preventScroll:true});
 tab.dispatchEvent(new CustomEvent('tab-change',{bubbles:true}));
}
for(const g of $$('[role=tablist]')){
 const tabs=$$('button',g);
 tabs.forEach((b,i)=>{
  b.onclick=()=>activate(b);
  b.onkeydown=e=>{
   let k=e.key,j={ArrowLeft:i-1,ArrowRight:i+1,Home:0,End:tabs.length-1}[k];
   if(j===undefined)return;
   e.preventDefault();activate(tabs[(j+tabs.length)%tabs.length],true);
  };
 });
}
// These are real fragment links so opening a tab in a new window keeps the chosen host.
$$('[data-target]').forEach(a=>a.addEventListener('click',e=>{
 if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;
 if(location.hash===a.hash){e.preventDefault();visit()}
}));
function visit(){
 const key=location.hash.slice(1);
 const target=document.getElementById(key);
 if(['routing','routing-examples','specialists'].includes(key)){$('#system').scrollIntoView();return}
 if(key==='starters'){$('#install').scrollIntoView();return}
 if(key==='fabius-motion'){$('#capabilities').scrollIntoView();return}
 if(!target)return;
 if(target.matches('details')){target.open=true;requestAnimationFrame(()=>target.scrollIntoView({block:'start'}))}
 const tab=target.matches('[role=tab]')?target:target.matches('[role=tabpanel]')?document.getElementById(target.getAttribute('aria-labelledby')):null;
 if(tab){
  activate(tab,true);
  tab.closest('section').scrollIntoView({block:'start'});
 }
}
window.addEventListener('hashchange',visit);
if(location.hash)document.addEventListener('DOMContentLoaded',visit,{once:true});
const steps=$$('.specs button'),map=$('.map'),wires=$('#wires'),list=$('.specs'),caseBox=$('#selection');
let current=-1;
function wireMap(){
 const base=map.getBoundingClientRect(),sm=innerWidth<720;
 if(!base.width)return;
 const pos=el=>{let r=el.getBoundingClientRect();return [r.left-base.left+r.width/2,r.top-base.top+r.height/2]};
 const [[x1,y1],[x,y]]=$$('.hubs i').map(pos);
 let routes='',lit='';
 function wire(d,on=false){let path='<path d="'+d+'" class="wire'+(on?' lit':'')+'" pathLength="1"/>';if(on)lit+=path;else routes+=path}
 wire('M'+x1+' '+y1+' L'+x+' '+y,true);
 const edge=base.width-4;
 steps.forEach((b,i)=>{
  const [x2,y2]=pos($('svg',b)),on=current===-1?i<2:current===i;
  b.classList.toggle('chosen',on);
  b.setAttribute('aria-pressed',String(i===current));
  if(sm){
   const top=list.getBoundingClientRect().top-base.top-6;
   const col=i%2?x2-23:x2-24;
   wire('M'+x+' '+y+' H'+edge+' V'+top+' H'+col+' V'+y2+' H'+x2,on);
  }else{
   let delta=(x2-x)*.5;
   wire('M'+x+' '+y+' C'+(x+delta)+' '+y+' '+(x2-delta)+' '+y2+' '+x2+' '+y2,on)
  }
 });
 wires.innerHTML=routes+lit;
}
function pick(i,returnFocus=false){
 let old=current;
 current=i;
 $('#defaultCase').hidden=i!==-1;caseBox.hidden=i===-1;
 if(i!==-1){
  const b=steps[i];
  $('.mono',caseBox).textContent=b.dataset.role;$('h3',caseBox).textContent=b.textContent;$('p',caseBox).textContent=b.dataset.detail;
  if(innerWidth<1024&&$('.case').getBoundingClientRect().top<header.offsetHeight) $('.case').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});
 }else if(returnFocus&&old>=0)steps[old].focus({preventScroll:true});
 wireMap()
}
steps.forEach((b,i)=>{
 b.onclick=()=>pick(i===current?-1:i)
});
$('#restore').onclick=()=>pick(-1,true);
new ResizeObserver(()=>{
 steps.forEach((b,i)=>b.style.left=innerWidth>=720?(16-26*Math.cos((i-6)*.25))+'%':'');
 wireMap();
}).observe(map);
document.fonts.ready.then(wireMap);
const io=new IntersectionObserver(entries=>{
 entries.forEach(({target,isIntersecting})=>{
  if(isIntersecting){target.classList.add('enter');io.unobserve(target)}
 })
},{threshold:.05});
$$('.reveal').forEach(s=>io.observe(s));
for(const b of $$('.copy')){
 let timeout;const box=b.closest('.terminal'),status=$('[role=status]',box);
 const original=b.innerHTML;
 b.onclick=async()=>{
 clearTimeout(timeout);status.textContent='';status.className='sr';
 if(b.getAttribute('aria-busy')==='true')return;
 b.setAttribute('aria-busy','true');
 $('.manual-copy',box)?.remove();
 const data=$$('.cmd code',box).map(x=>x.textContent).join('\n');
 try{
   await navigator.clipboard.writeText(data);
   b.innerHTML='<svg width="17" height="17" viewBox="0 0 24 24"><path fill="none" d="M4 12l5 5 11-11" stroke="currentColor" stroke-width="2.4"/></svg>Copied';
   b.classList.add('done');status.textContent='Commands copied.';
 }catch{
   const fallback=document.createElement('textarea');
   fallback.readOnly=true;
   fallback.className='manual-copy';
   fallback.setAttribute('aria-label','Installation commands');
   fallback.value=data;fallback.rows=Math.max(3,data.split('\n').length+1);
   status.before(fallback);fallback.focus();fallback.select();
   b.removeAttribute('aria-busy');b.classList.remove('done');b.innerHTML=original;
   status.className='';status.textContent='Copy the selected commands manually.';return;
 }
 b.removeAttribute('aria-busy');timeout=setTimeout(()=>{b.classList.remove('done');b.innerHTML=original;status.textContent='';status.className='sr'},3200);
 };
}
})();
