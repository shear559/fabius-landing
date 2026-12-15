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
// A local illustration. The complete examples remain readable without motion or JS.
const reel=$('.dispatch'),shots=$$('.take',reel).map(el=>{
 const prompt=$('.request',el).textContent;
 const copy=document.createElement('span');copy.className='prompt-copy';copy.setAttribute('aria-hidden','true');
 $('.script',el).append(copy);
 return {el,prompt,copy}
});
// The trace is drawn in actual CSS pixels so the line meets each node at any width.
const relays=$$('.relay>svg',reel);
new ResizeObserver(([{contentRect:{width:w,height:h}}])=>{
 if(!w||!h)return;
 const middle=w/2,join=h*.4,stem='M'+middle+' 0V'+join;
 const arms=[w*.25,w*.75].map(x=>'M'+middle+' '+join+' C'+middle+' '+h*.79+' '+x+' '+h*.46+' '+x+' '+h);
 for(const svg of relays){
  svg.setAttribute('viewBox','0 0 '+w+' '+h);
  const paths=[stem,...arms];
  $('.wire-bed',svg).setAttribute('d',paths.join(' '));
  $$('.transfer',svg).forEach((path,i)=>path.setAttribute('d',paths[i]))
 }
}).observe($('.relay',reel));

// Schedule the next character or stage only. The reading interval needs no animation loop.
const duration=11000,stages=[['sent',2590],['routed',3160],['matched',3970],['listed',4420],['leaving',10500]];
let elapsed=0,started=null,timer=0,inView=false,take=-1;
function playShot(){
 const now=(elapsed+(started===null?0:performance.now()-started))%(shots.length*duration);
 const i=Math.floor(now/duration),t=now%duration;
 const {el,prompt,copy}=shots[i];
 if(i!==take){
  if(take>=0)shots[take].el.classList.remove('is-live');
  take=i;el.classList.add('is-live')
 }
 const pace=2230/prompt.length;
 const count=Math.min(prompt.length,Math.max(0,Math.floor((t-120)/pace)+1));
 if(copy.textContent.length!==count)copy.textContent=prompt.slice(0,count);
 let next=count<prompt.length?120+pace*count:duration;
 for(const [state,at] of stages){
  el.classList.toggle(state,t>=at);
  if(t<at)next=Math.min(next,at)
 }
 if(started!==null)timer=setTimeout(playShot,Math.max(1,Math.ceil(next-t)))
}
function syncReel(){
 clearTimeout(timer);
 if(started!==null){elapsed+=performance.now()-started;started=null}
 const enabled=!reduced.matches&&!navigator.connection?.saveData;
 reel.classList.toggle('playing',enabled);
 if(!enabled)return;
 if(inView&&!document.hidden)started=performance.now();
 playShot()
}
new IntersectionObserver(([entry])=>{
 inView=entry.isIntersecting&&entry.intersectionRatio>=.25;syncReel()
},{threshold:[0,.25]}).observe(reel);
reduced.addEventListener('change',syncReel);
document.addEventListener('visibilitychange',syncReel);
syncReel();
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
