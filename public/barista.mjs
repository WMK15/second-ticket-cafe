import {cafeSound,serviceCues,audioState} from './cafe-sound.mjs';
import {draw,project} from './diner-art.mjs';
import {MENU,SHIFTS} from './diner-menu.mjs';
import {shiftRoom,step,ticketList,startPrep,startWalk,callPickup,dispatchOptions,useDispatch,STATIONS,startRecipe,prepClock,restoreCounter,behindCounter} from './diner-service.mjs';
import {blendPoint,patience} from './diner-visual.mjs';
const $=id=>document.getElementById(id),floor=$('floor');
const KEY='second-ticket-barista-v1';
let data={unlocked:0,best:{},room:null,sound:false};
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved&&Number.isInteger(saved.unlocked)&&SHIFTS[saved.unlocked])data={...data,...saved};}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(data));}catch{}};
let selectedStation=null,lastStation='',room=shiftRoom(0),playing=false,clock=0,cursor=null,generation=0,presenter='',lastModel=0,lastSet='',lastNotice='',lastVisual='',lastTickets='',lastTables='',lastStaff='';
const sec=n=>Math.max(0,Math.ceil(n)),fmt=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
const node=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el;};
const button=(text,fn)=>{const b=node('button',text);b.type='button';b.onclick=fn;return b;};
const SVG='http://www.w3.org/2000/svg';
const ART={
 espresso:'M4 8h12v5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Zm12 1h2a2 2 0 1 1 0 4h-2M3 21h16M8 3v2m4-2v2',
 latte:'M4 8h12v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4Zm12 1h2a2 2 0 1 1 0 4h-2M3 21h16m-13-9c2-3 4 3 8 0M8 3v2m4-2v2',
 iced:'M6 6h13l-2 15H8Zm1 5h11M11 6l2-4h4m-7 13 1 1m3-3 1 1',
 croissant:'M3 15C3 8 8 5 12 5s9 3 9 10l-4 3-3-3h-4l-3 3Zm6-9-2 6m8-6 2 6m-7-1h4',
 bun:'M4 13c0-5 4-8 9-8 4 0 7 3 7 7 0 5-4 8-9 8-4 0-7-2-7-7Zm4 0c0-3 3-5 5-5 3 0 4 2 4 4 0 3-3 5-5 5s-3-2-3-3c0-2 2-3 3-3'
};
function icon(id){
 const svg=document.createElementNS(SVG,'svg'),path=document.createElementNS(SVG,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','recipe-icon');
 path.setAttribute('d',ART[id]||ART.espresso);svg.append(path);return svg;
}
function dish(id,text=MENU[id].name,tag='span'){const el=node(tag,text);el.className='dish';el.prepend(icon(id));return el;}
function paintPatience(){
 for(const g of room.guests){
  const look=patience(room,g),meter=$('due'+g.id);
  if(meter&&look){
   meter.value=look.value;meter.dataset.tone=look.tone;meter.setAttribute('aria-valuetext',look.description);
  }
  const group=g.table&&floor.querySelector('[data-table-patience="'+g.table+'"]');
  if(group&&look){group.dataset.tone=look.tone;group.lastElementChild.setAttribute('width',36*look.value);}
 }
}
const eased=new Map();
let sceneActors=new Map();
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
function shown(a,now){return blendPoint(a.from,a.to,reduced.matches?1:(now-a.at)/130);}
function frame(now){
 for(const [role,a] of eased){
  const el=sceneActors.get(role);
  if(el&&a.from!==a.to){
   const pos=shown(a,now);el.setAttribute('transform','translate('+project(...pos).join(',')+')');
   if(now-a.at>=130||reduced.matches)a.from=a.to;
  }
 }
 requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
function paintRoom(){
 const now=performance.now();
 const order=Object.entries(room.people).map(([role,a])=>{
  const next=a.point;let state=eased.get(role);
  if(!state||state.generation!==generation){state={from:next,to:next,at:now,generation};eased.set(role,state);}
  else if(state.to[0]!==next[0]||state.to[1]!==next[1]){
   state.from=shown(state,now);state.to=next;state.at=now;
  }
  const depth=role==='you'||next[1]>=7?19+next[0]*.01:next[0]+next[1]+.45;
  return {role,drink:!!a.drink,depth};
 });
 // Repaint static scenery only when guests, occlusion or held items change.
 const sorted=[...order,...[5,5,7,9,9,12,18,...room.tables.map(t=>t.x+t.z)].map(depth=>({role:'layer'+depth,depth}))].sort((a,b)=>a.depth-b.depth);
 const visual=JSON.stringify([sorted.map(a=>[a.role,a.drink]),room.tables,room.guests.map(g=>[g.id,g.state]),cursor]);
 if(visual!==lastVisual){
  const positions=Object.fromEntries([...eased].map(([role,a])=>[role,shown(a,now)]));
  draw(floor,room,cursor,positions);lastVisual=visual;
  sceneActors=new Map([...floor.querySelectorAll('[data-sprite]')].map(e=>[e.getAttribute('data-sprite'),e]));
 }
 // A new shift can reuse the same static scene but must not inherit an old tween.
 for(const [role,a] of eased)if(a.from===a.to&&sceneActors.has(role)){
  sceneActors.get(role).setAttribute('transform','translate('+project(...a.to).join(',')+')');
 }
}

const music=$('cafeMusic');
const musicMessage=(text='')=>{$('audioMessage').textContent=text;$('audioMessage').hidden=!text;};
const sound=cafeSound(url=>{
 if(!url.endsWith('/coffee-house.mp3'))return new Audio(url);
 music.src=url;return music;
},()=>musicMessage('Music couldn’t start. Toggle Sound to retry.'));
for(const type of ['playing','pause','error'])music.addEventListener(type,()=>{
 music.dataset.playback=type;
 if(type==='playing')musicMessage();
 if(type==='error'&&data.sound)musicMessage('Music couldn’t load. Toggle Sound to retry.');
});
sound.setEnabled(data.sound);
sound.setVisible(!document.hidden);
const demo=$('demoDialog'),demoPlayer=$('demoPlayer');
let demoOpenedAt=null;
document.addEventListener('visibilitychange',()=>sound.setVisible(!document.hidden&&!demo.open));
$('openGuide').onclick=()=>{if(playing){data.room=room;save();}location.assign('./how-to-play');};
$('openDemo').onclick=()=>{
 if(demo.open)return;
 demoOpenedAt=performance.now();
 sound.setVisible(false);demoPlayer.muted=!data.sound;demo.showModal();
 demoPlayer.play().catch(()=>{});
};
$('closeDemo').onclick=()=>demo.close();
demo.addEventListener('close',()=>{
 demoPlayer.pause();
 if(playing&&demoOpenedAt!==null)clock+=performance.now()-demoOpenedAt;
 demoOpenedAt=null;sound.setVisible(!document.hidden);
 $('openDemo').focus({preventScroll:true});
});
demo.addEventListener('click',e=>{if(e.target===demo)demo.close();});
let selectedShift=0,focusShift=0;
const shifts=$('shiftOptions'),shiftToggle=$('shiftToggle');
function picker(selected=data.unlocked){
 selectedShift=selected;
 $('shiftValue').textContent=(selected+1)+'. '+SHIFTS[selected].name;
 shifts.replaceChildren(...SHIFTS.map((s,i)=>{
  const locked=i>data.unlocked,o=document.createElement('li');
  o.dataset.index=i;o.tabIndex=-1;o.setAttribute('role','option');
  o.setAttribute('aria-selected',String(i===selected));o.setAttribute('aria-disabled',String(locked));
  o.append(node('span',(i+1)+'. '+s.name));if(locked)o.append(node('small','Locked'));
  else if(i===selected)o.append(node('small','Selected'));
  return o;
 }));
 $('resume').hidden=!data.room;
 const b=data.best[selected];$('records').textContent=b?'Best on this browser: £'+b:'Earn £'+SHIFTS[selected].target+' to clear this shift.';
}
function positionShifts(){
 const r=shiftToggle.getBoundingClientRect(),below=window.innerHeight-r.bottom-12,above=r.top-12;
 const flip=below<215&&above>below,height=Math.max(96,Math.min(285,flip?above:below));
 Object.assign(shifts.style,{left:r.left+'px',width:r.width+'px',maxHeight:height+'px',top:flip?'auto':(r.bottom+5)+'px',bottom:flip?(window.innerHeight-r.top+5)+'px':'auto'});
}
function focusOption(index){
 focusShift=Math.max(0,Math.min(data.unlocked,index));
 const o=shifts.querySelector('[data-index="'+focusShift+'"]');
 o?.focus({preventScroll:true});o?.scrollIntoView({block:'nearest'});
}
function openShifts(index=selectedShift){
 if(shifts.matches(':popover-open'))return;
 positionShifts();shifts.showPopover();shiftToggle.setAttribute('aria-expanded','true');focusOption(index);
}
function closeShifts(returnFocus=false){
 if(!shifts.matches(':popover-open'))return;
 shifts.hidePopover();shiftToggle.setAttribute('aria-expanded','false');
 if(returnFocus)shiftToggle.focus({preventScroll:true});
}
function selectShift(index){
 if(!Number.isInteger(index)||index<0||index>data.unlocked)return;
 closeShifts(true);picker(index);$('start').textContent='Start shift';
}
shiftToggle.onclick=()=>shifts.matches(':popover-open')?closeShifts(true):openShifts();
shiftToggle.addEventListener('keydown',e=>{
 if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();openShifts(e.key==='Home'?0:e.key==='End'?data.unlocked:selectedShift);}
});
shifts.addEventListener('click',e=>{const o=e.target.closest('[data-index]');if(o)selectShift(Number(o.dataset.index));});
shifts.addEventListener('keydown',e=>{
 if(e.key==='Tab'){e.preventDefault();closeShifts(false);(e.shiftKey?shiftToggle:$('start')).focus({preventScroll:true});return;}
 if(!['Escape','ArrowDown','ArrowUp','Home','End','Enter',' '].includes(e.key))return;
 e.preventDefault();e.stopPropagation();
 if(e.key==='Escape'){closeShifts(true);return;}
 if(e.key==='Enter'||e.key===' '){selectShift(focusShift);return;}
 focusOption(e.key==='Home'?0:e.key==='End'?data.unlocked:focusShift+(e.key==='ArrowDown'?1:-1));
});
window.addEventListener('resize',()=>{if(shifts.matches(':popover-open'))positionShifts();});
function menu(){
 $('resultOverlay').hidden=true;
 if(playing){data.room=room;save();}
 playing=false;sound.setPlaying(false);generation++;selectedStation=null;room=shiftRoom(0);
 $('overlayTitle').textContent='Open the café';
 $('overlayText').textContent='You work behind the counter. When a ticket comes in, click a machine and choose what to make. Then call a waiter to collect it.';
 $('start').textContent='Start shift';$('startOverlay').hidden=false;picker();render();
}
function begin(index,resume=false){
 $('resultOverlay').hidden=true;
 generation++;room=resume?restoreCounter(structuredClone(data.room)):shiftRoom(index);room.rankUntil=null;room.preferred=null;
 clock=performance.now()-room.elapsed*1000;playing=true;lastModel=-10;lastSet='';selectedStation=null;lastNotice='';cursor=null;
 sound.setPlaying(true);
 $('startOverlay').hidden=true;data.room=room;save();render();$('feedback').focus({preventScroll:true});
}
function finish(){
 playing=false;sound.setPlaying(false);generation++;selectedStation=null;const passed=room.earned>=room.shift.target,i=room.shiftIndex;
 if(passed){data.unlocked=Math.max(data.unlocked,Math.min(i+1,SHIFTS.length-1));data.best[i]=Math.max(data.best[i]??0,room.earned);}
 data.room=null;save();
 const advance=passed&&i<SHIFTS.length-1,next=advance?i+1:i;
 $('resultTitle').textContent=passed?(i===SHIFTS.length-1?'All six shifts cleared':'Shift cleared'):'Short of target';
 $('resultSubtitle').textContent=(i+1)+'. '+room.shift.name;
 $('resultEarned').textContent='£'+room.earned;
 $('resultGoal').textContent=passed?'£'+room.shift.target+' target reached':'£'+room.shift.target+' needed';
 $('resultServed').textContent=room.served;$('resultLost').textContent=room.lost;
 $('resultNext').textContent=advance?'Start next shift':passed?'Play again':'Retry shift';
 $('resultNext').onclick=()=>begin(next);
 $('resultOverlay').dataset.result=passed?'pass':'fail';
 $('startOverlay').hidden=true;$('resultOverlay').hidden=false;render();$('resultNext').focus({preventScroll:true});
}
function openStation(station,focus=false){
 if(!playing)return;
 selectedStation=station;renderStations();
 if(focus&&station){$('closeStation').focus({preventScroll:true});if(matchMedia('(max-width: 860px)').matches)$('stationMenu').scrollIntoView({block:'nearest'});}
}
function renderStations(){
 for(const [id,station] of Object.entries({coffee:'coffeeStation',pastry:'pastryStation'})){
  $(station).disabled=!playing;$(station).setAttribute('aria-expanded',String(selectedStation===id));
 }
 const active=prepClock(room);
 $('prepStatus').hidden=!playing||!active;
 if(active){
  const label=active.recipe.name;
  if($('prepName').textContent!==label)$('prepName').textContent=label;
  $('prepTime').textContent=active.walking?'Walking to station':active.remaining.toFixed(1)+'s';
  $('prepProgress').max=active.full;$('prepProgress').value=active.full-active.remaining;
 }
 $('stationMenu').hidden=!selectedStation;
 if(!selectedStation){lastStation='';return;}
 const k=JSON.stringify([selectedStation,room.playerJob?.type==='prep']);
 if(k===lastStation)return;
 lastStation=k;
 $('stationTitle').textContent=STATIONS[selectedStation].name;
 $('stationHint').textContent=active?'Finish the current item first.':'Choose a recipe.';
 const recipes=Object.entries(MENU).filter(([,r])=>r.station===selectedStation);
 $('stationRecipes').replaceChildren(...recipes.map(([id,recipe])=>{
  const li=document.createElement('li'),b=button('Prepare '+recipe.name,()=>{
   if(startRecipe(room,id)){selectedStation=null;render();$(recipe.station==='coffee'?'coffeeStation':'pastryStation').focus({preventScroll:true});}
  });
  b.replaceChildren(dish(id,recipe.name),node('span',(recipe.ms/1000).toFixed(1)+'s'));
  b.setAttribute('aria-label','Prepare '+recipe.name);b.disabled=room.playerJob?.type==='prep';li.append(b);return li;
 }));

}
function tickets(){
 const list=ticketList(room);
 const k=JSON.stringify([playing,room.playerJob?.type,room.playerJob?.id,room.playerJob?.index,list.map(g=>[g.id,g.course,g.state,g.called,g.items.map(i=>i.state)])]);
 if(k===lastTickets)return;
 lastTickets=k;
 $('actions').replaceChildren(...list.map((g,index)=>{
  const card=document.createElement('article');card.className='ticket';card.dataset.urgent=String(g.timed||index===0&&list.length>1);
  const title=node('h3',g.name),due=document.createElement('progress');due.id='due'+g.id;due.className='patience-meter';due.max=1;due.setAttribute('aria-label',g.name+'’s patience');
  const detail=node('p',(g.takeaway?'Takeaway':'Eat in, table '+g.table)+(g.course?' / Extra order':'')+(g.timed?' / In a rush':''));
  card.append(title,detail,due);
  if(g.state==='ticket')g.items.forEach((i,n)=>{
   if(i.state==='done'){card.append(dish(i.id,MENU[i.id].name+' ready','p'));return;}
   const active=room.playerJob?.type==='prep'&&room.playerJob?.id===g.id&&room.playerJob.index===n;
   card.append(dish(i.id,MENU[i.id].name+(active?' / In progress':''),'p'));
  });
  if(g.state==='ready'&&!g.called){
   const b=button('Call waiter for '+g.name,()=>{if(callPickup(room,g.id)){render();}});b.disabled=!playing;card.append(b);
  }
  if(g.called)card.append(node('p',g.state==='delivery'?'On the way':'Waiting at the pass'));
  return card;
 }));
}
function render(){
 paintRoom();
 $('shift').textContent=playing?(room.shiftIndex+1)+'. '+room.shift.name:room.closed?'Doors closed':'Before opening';
 const remaining=sec(room.shift.seconds-room.elapsed);$('timer').textContent=playing?fmt(remaining):'—:—';$('timer').dataset.urgent=String(playing&&remaining<=15);
 $('score').hidden=!(playing||room.closed);$('earned').textContent='£'+room.earned;$('target').textContent='£'+room.shift.target;$('servedCount').textContent=room.served;
 const pending=room.guests.filter(g=>['waiting','seating'].includes(g.state));
 $('queue').textContent=playing?pending.filter(g=>!g.takeaway).length+' waiting to sit / '+pending.filter(g=>g.takeaway).length+' takeaway':'Doors closed';
 $('delay').textContent=playing&&room.delays?room.delays+(room.delays===1?' aisle delay':' aisle delays'):'';
 const notice=playing||room.closed?room.notice:'Tickets appear when the waiters take orders.';
 if(notice!==lastNotice){$('feedback').textContent=notice;lastNotice=notice;}
 const ts=JSON.stringify(room.tables.map(t=>[t.phase,t.guest]));
 if(ts!==lastTables){lastTables=ts;$('tables').replaceChildren(...room.tables.map(t=>{const el=document.createElement('li');el.append(node('b',t.name),node('span',t.phase==='empty'?'Free':t.guest+(t.phase==='served'?' / Served':'')));return el;}));}
 const staff=JSON.stringify(['waiter','waiter2'].map(id=>[room.people[id].job?.task,room.people[id].job?.id]));
 if(staff!==lastStaff){lastStaff=staff;$('waiterLog').replaceChildren(...['waiter','waiter2'].map(role=>{
  const w=room.people[role],job=w.job?.task,g=room.guests.find(g=>g.id===w.job?.id);
  const guest=g?.name||'guest';
  const label={seat:'Greeting '+guest,escort:'Seating '+guest,take:'Taking '+guest+'’s order',brief:'Bringing a ticket',collect:'At the pickup pass',deliver:'Delivering to '+guest}[job]||'On standby';
  const row=node('li','');row.className='staff-card';row.dataset.role=role;row.dataset.busy=String(!!job);
  const id=node('span',w.name[0]);id.setAttribute('aria-hidden','true');
  const text=node('span','');text.append(node('strong',w.name),node('small',label));row.append(id,text);return row;
 }));}
 tickets();paintPatience();renderStations();
}
async function rank(){
 if(!presenter||room.elapsed-lastModel<5)return;
 const options=dispatchOptions(room),set=options.map(o=>o.id).join('|');
 if(options.length<2||lastSet===set)return;
 lastSet=set;lastModel=room.elapsed;const current=room,run=generation;
 // Give the model a short window. It never stops a called pickup or holds the floor indefinitely.
 current.rankUntil=room.elapsed+2.3;
 try{
  const res=await fetch('./api/waiter',{method:'POST',headers:{'content-type':'application/json','x-demo-code':presenter},body:JSON.stringify({priority:'orders',options}),signal:AbortSignal.timeout(3600)});
  const result=await res.json();if(!res.ok||run!==generation)return;
  useDispatch(current,result.job);
  $('dispatchSource').textContent=result.source==='openai'?'AI dispatch chose the next available ticket.':'Trigger.dev chose the next available ticket.';
 }catch{}finally{current.rankUntil=null;}
}
let lastSecond=-1;
setInterval(()=>{
 if(!playing||demoOpenedAt!==null)return;
 rank();const before=room.lastStep,audioBefore=audioState(room);step(room,(performance.now()-clock)/1000);
 for(const cue of serviceCues(audioBefore,audioState(room)))sound.cue(cue);
 if(room.closed){finish();return;}
 if(room.lastStep!==before)render();
 const now=Math.floor(room.elapsed);if(now!==lastSecond){lastSecond=now;if(now%3===0)save();}
},40);
floor.addEventListener('click',e=>{const machine=e.target.closest('[data-station]');if(machine){openStation(machine.dataset.station,true);return;}const loc=e.target.closest('[data-x][data-z]');if(loc&&playing){const spot=[Number(loc.dataset.x),Number(loc.dataset.z)];if(startWalk(room,spot)){cursor=spot;render();}}});
window.addEventListener('keydown',e=>{
 if(e.key==='Escape'){
   if(selectedStation){$('closeStation').click();return;}
 }
 if(!playing||e.target.closest('input,select,button,summary,a'))return;
 const d=({arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1],arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0]})[e.key.toLowerCase()];
 if(d&&startWalk(room,room.people.you.point.map((v,i)=>v+d[i])))e.preventDefault();
});
$('coffeeStation').onclick=()=>openStation(selectedStation==='coffee'?null:'coffee');
$('pastryStation').onclick=()=>openStation(selectedStation==='pastry'?null:'pastry');
$('closeStation').onclick=()=>{const id=selectedStation==='coffee'?'coffeeStation':'pastryStation';openStation(null);$(id).focus({preventScroll:true});};
document.addEventListener('pointerdown',e=>{if(!shifts.contains(e.target)&&!shiftToggle.contains(e.target))closeShifts();});
$('start').onclick=()=>{closeShifts();begin(selectedShift);};$('resume').onclick=()=>{if(data.room)begin(data.room.shiftIndex,true);};

$('restart').onclick=menu;$('resultMenu').onclick=menu;
function soundLabel(){
 const b=$('sound'),svg=document.createElementNS(SVG,'svg'),path=document.createElementNS(SVG,'path');
 svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.setAttribute('class','speaker-icon');
 path.setAttribute('d','M3 9v6h4l5 4V5L7 9Z '+(data.sound?'M15 9a4 4 0 0 1 0 6m3-8a7 7 0 0 1 0 10':'M16 10l4 4m0-4-4 4'));
 svg.append(path);b.replaceChildren(svg);
 b.setAttribute('aria-pressed',String(data.sound));b.title=data.sound?'Mute sound':'Enable sound';
}
$('sound').onclick=()=>{data.sound=!data.sound;musicMessage();sound.setEnabled(data.sound,true);soundLabel();save();};
fetch('./api/status',{signal:AbortSignal.timeout(3000)}).then(r=>r.json()).then(r=>{$('unlock').hidden=!r.configured;}).catch(()=>{});
picker();soundLabel();render();
