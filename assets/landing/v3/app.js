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
// Play a local prompt over the same full map. Nothing is submitted.
const diagram=$('.map'),wires=$('#wires'),promptLine=$('.prompt'),typed=$('.prompt .written');
const hubs=$$('.hubs span'),nodes=$$('.specs span');
const cases=[
 ['Design a file uploader that resumes after an outage.', 'Disciplina','Machina'],
 ['What are the odds of a six in three rolls? Check in code.', 'Scientia','Disciplina'],
 ['Compare studies on how data quality affects AI models.', 'Scientia','Doctrina']
];
// Invisible copies reserve exactly the height of the longest prompt at any width.
for(const [phrase] of cases){
 const reserve=document.createElement('span');
 reserve.textContent=phrase;reserve.className='reserve';promptLine.append(reserve)
}
const compact=matchMedia('(max-width:880px)'),svgNS='http://www.w3.org/2000/svg';
let sequence=[],inView=false,elapsed=0,before=null,loop=0,frame=0;
function wire(){
 const bounds=diagram.getBoundingClientRect(),column=compact.matches;
 const center=el=>{const r=el.getBoundingClientRect();return [r.left-bounds.left+r.width/2,r.top-bounds.top+r.height/2]};
 const pos=el=>center($('i',el));
 const [a,b]=hubs.map(pos),out=promptLine.getBoundingClientRect();
 wires.setAttribute('viewBox','0 0 '+bounds.width+' '+bounds.height);
 wires.replaceChildren();
 const links=[column?'M'+a[0]+','+(out.bottom-bounds.top)+'V'+a[1]:'M'+out.width+','+a[1]+'H'+a[0],
               'M'+a+'L'+b];
 const [left,right]=nodes.slice(0,2).map(pos);
 const shelf=$('.specs').getBoundingClientRect().top-bounds.top-17,edge=bounds.width-4;
 for(const [n,element] of nodes.entries()){
   const [x,y]=pos(element);
   const rail=n%2?(right[0]-left[0]+5):5;
   const hinge=b[0]+(x-b[0])*.55;
   links.push(column?'M'+b+'H'+edge+'V'+shelf+'H'+rail+'V'+y+'H'+x:
    'M'+b+'C'+hinge+','+b[1]+' '+hinge+','+y+' '+x+','+y);
 }
 function make(d,cls){
  const p=document.createElementNS(svgNS,'path');
  p.setAttribute('d',d);p.setAttribute('pathLength','1');p.setAttribute('class',cls);wires.append(p);return p;
 }
 links.forEach(d=>make(d,'basewire'));
 sequence=links.map((d,i)=>({line:make(d,i<2?'trail':'trail branch'),label:i<2?hubs[i]:nodes[i-2],start:i<2?2380+490*i:3360,length:i<2?490:850}));
 renderMap();
}
function renderMap(){
 const still=reduced.matches||navigator.connection?.saveData===true;
 const t=still?5900:elapsed%8200;
 const [phrase,...selected]=cases[still?0:Math.floor(elapsed/8200)%cases.length];
 const content=phrase.slice(0,Math.max(1,Math.ceil(t/1960*phrase.length)));
 if(typed.textContent!==content)typed.textContent=content;
 promptLine.classList.toggle('writing',t<2340);
 typed.style.opacity=Math.min(1,(8200-t)/320);
 sequence.forEach(({line,label,start,length},i)=>{
  const on=i<2||selected.includes(label.textContent.trim());
  const ratio=on?Math.max(0,Math.min(1,(t-start)/length)):0;
  if(line.style.opacity==='0'&&!ratio)return;
  const opacity=ratio>0?Math.min(1,(8200-t)/460):0;
  line.style.opacity=opacity;line.style.strokeDashoffset=1-ratio;
  label.classList.toggle('arrived',ratio>.98&&t<8010);
 });
}
function playMap(time){
 frame=0;
 if(!inView||document.hidden||reduced.matches||navigator.connection?.saveData)return;
 if(before!==null)elapsed=(elapsed+Math.max(0,time-before))%(8200*cases.length);
 before=time;renderMap();
 const t=elapsed%8200;
 if(t>4300&&t<7700)loop=setTimeout(()=>{frame=requestAnimationFrame(playMap)},7702-t);
 else frame=requestAnimationFrame(playMap);
}
function syncMap(){
 clearTimeout(loop);cancelAnimationFrame(frame);before=null;renderMap();
 if(inView&&!document.hidden)frame=requestAnimationFrame(playMap);
}
new ResizeObserver(wire).observe(diagram);
compact.addEventListener('change',wire);document.fonts.ready.then(wire);
new IntersectionObserver(entries=>{
 const visible=entries[entries.length-1].isIntersecting;
 if(visible!==inView){inView=visible;syncMap()}
},{rootMargin:'0px 0px -8% 0px'}).observe(diagram);
document.addEventListener('visibilitychange',syncMap);reduced.addEventListener('change',syncMap);
wire();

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
