import{makeRoom,jobs,path,walkable,near,perform,taskPicker,advance}from './diner-engine.mjs';
import{MENU,SHIFTS}from './diner-menu.mjs';
import{draw}from './diner-art.mjs';
const by=id=>document.getElementById(id),floor=by('floor');
let room=makeRoom(),started=false,blocked={you:false,waiter:false},hasLive=false,enabled=false,code='',turn=0,clock=0,hover=null,end=false;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const msg=t=>by('feedback').textContent=t;
const bot=t=>by('waiterLog').textContent=t;
const KEY='second-ticket-save-v1';
let progress={unlocked:0,best:{},checkpoint:null,sound:false};
try{const saved=JSON.parse(localStorage.getItem(KEY)||'null');if(saved&&Number.isInteger(saved.unlocked)&&saved.unlocked>=0&&saved.unlocked<SHIFTS.length)progress={...progress,...saved};}catch{}
let audio;
function save(){try{localStorage.setItem(KEY,JSON.stringify(progress));}catch{}}
function tone(notes){
 if(!progress.sound||!audio)return;
 for(const [i,n]of notes.entries()){
  const osc=audio.createOscillator(),gain=audio.createGain(),at=audio.currentTime+.09*i;
  osc.type='sine';osc.frequency.value=n;gain.gain.setValueAtTime(.045,at);gain.gain.exponentialRampToValueAtTime(.001,at+.16);osc.connect(gain).connect(audio.destination);osc.start(at);osc.stop(at+.18);
 }
}
const shiftPick=by('shiftPick');
function menu(next=progress.unlocked){
 shiftPick.replaceChildren(...SHIFTS.map((s,i)=>{
  const o=document.createElement('option');o.value=i;o.textContent=(i+1)+'. '+s.name+(i>progress.unlocked?' (locked)':'');o.disabled=i>progress.unlocked;return o;
 }));
 shiftPick.value=next;
 by('resume').hidden=!progress.checkpoint;
 const result=progress.best[next];
 by('records').textContent=result?'Best on this browser: £'+result.earnings+' in '+fmt(result.elapsed):'Earn £'+SHIFTS[next].target+' to clear this shift.';
}
shiftPick.addEventListener('change',()=>{menu(Number(shiftPick.value));by('start').textContent='Start shift';});
function finish(){
 end=true;turn++;blocked={you:false,waiter:false};
 const {earnings,shiftIndex,shift,elapsed}=room, passed=earnings>=shift.target;
 if(passed){
  if(shiftIndex<SHIFTS.length-1)progress.unlocked=Math.max(progress.unlocked,shiftIndex+1);
  const prev=progress.best[shiftIndex];if(!prev||earnings>prev.earnings||earnings===prev.earnings&&elapsed<prev.elapsed)progress.best[shiftIndex]={earnings,elapsed};
 }
 progress.checkpoint=null;save();
 by('overlayTitle').textContent=passed?(shiftIndex===SHIFTS.length-1?'All six shifts cleared':'Shift cleared'):'Try this shift again';
 by('overlayText').textContent='£'+earnings+' earned / £'+shift.target+' target. '+room.served+' served, '+room.lost+' walked out'+(room.next<shift.orders.length?' before closing':'')+'.';
 menu(passed?Math.min(SHIFTS.length-1,shiftIndex+1):shiftIndex);
 by('start').textContent=passed&&shiftIndex<SHIFTS.length-1?'Start next shift':'Start shift';
 by('startOverlay').hidden=false;
 tone(passed?[440,554,659]:[330,220]);
}
function checkpoint(){if(started&&!end){progress.checkpoint=room;save();}}

const verb=(job)=>({order:'Taking an order',brew:'Making a drink',serve:'Serving a drink'})[job.kind];
function fmt(sec){return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}
function updater(){
 if(!started||end)return;
 const last=room.elapsed;
 advance(room,Math.floor((performance.now()-clock)/1000));
 if(room.closed){finish();render();return;}
 if(last!==room.elapsed){render();if(room.elapsed%3===0)checkpoint();}
}
setInterval(updater,200);
function render(){
 draw(floor,room,hover);
 by('shift').textContent=started?(room.shiftIndex+1)+'. '+room.shift.name:'Before opening';
 by('timer').textContent=started?fmt(Math.max(0,room.shift.seconds-room.elapsed))+' left':'0:00';
 by('total').textContent=started?'£'+room.earnings+' of £'+room.shift.target+' / '+room.served+' served':'No orders served';
 by('queue').textContent=started?room.queue.length+' at the door'+(room.lost?' / '+room.lost+' walked out':''):'Doors closed';
 by('held').textContent=room.people.you.drink?'Carrying: '+MENU[room.tables.find(t=>t.id===room.people.you.drink).ticket.items[room.people.you.item].id].name:room.people.you.greeting?'Guest with you':'';
 const choices=by('actions'), available=started&&!end?jobs(room,'you'):[];
 const key=JSON.stringify([blocked.you,available.map(j=>[j.id,j.label,near(room.people.you.point,j.spot)])]);
 if(choices.dataset.key!==key){choices.dataset.key=key;choices.replaceChildren();
 for(const job of available){
  const b=document.createElement('button');b.type='button';b.textContent=job.label;b.dataset.near=String(near(room.people.you.point,job.spot));
  b.disabled=blocked.you;b.addEventListener('click',()=>go('you',job.spot,job.id));choices.append(b);
 }}
 by('tables').replaceChildren(...room.tables.map(t=>{
  const l=document.createElement('li'),b=document.createElement('b'),s=document.createElement('span');
  b.textContent=t.phase==='empty'?t.name:t.guest;
  s.textContent=({empty:'Free',seated:'Ready to order',ordered:t.ticket?.items.filter(i=>i.phase!=='served').map(i=>MENU[i.id].name).join(' + '),served:'Paid'})[t.phase];
  if(t.ticket&&t.phase!=='served')s.textContent+=' ('+Math.max(0,t.ticket.deadline-room.elapsed)+'s)';
  if(t.phase==='served')s.className='served';
  l.append(b,s);return l;
 }));
 const options=jobs(room,'waiter');
 by('waiterOrder').disabled=!started||blocked.waiter||end||!options.some(j=>j.kind==='order');
 by('waiterDrink').disabled=!started||blocked.waiter||end||!options.some(j=>['brew','serve'].includes(j.kind));
 by('unlock').hidden=!hasLive||enabled;
}
async function go(role,point,job,isReserved=false){
 if(!started||end||!isReserved&&blocked[role])return;
 const actor=room.people[role],route=path(actor.point,point),serial=turn;
 if(!route){blocked[role]=false;render();return}
 blocked[role]=true;hover=role==='you'?point:hover;render();
 for(const step of route){
  await wait(role==='you'?92:128);
  if(serial!==turn)return;
  actor.point=step;draw(floor,room,hover);
 }
 if(job){
  const action=jobs(room,role).find(j=>j.id===job);
  if(action?.duration){(role==='you'?msg:bot)(action.label+'…');await wait(action.duration);}
  else if(role==='waiter')await wait(250);
  if(serial!==turn)return;
  const result=perform(room,role,job);
  (role==='you'?msg:bot)(result||'That ticket is no longer available.');
  if(result)tone(job.startsWith('serve')?[523,659]:[392]);
 }
 blocked[role]=false;
 if(room.closed)finish();else if(job)checkpoint();
 render();
}
async function callWaiter(priority){
 if(!started||end||blocked.waiter)return;
 const kind=priority==='orders'?['order']:['brew','serve'];
 let eligible=jobs(room,'waiter').filter(j=>kind.includes(j.kind));
 if(!eligible.length)return;
 const serial=turn;blocked.waiter=true;bot('Checking the next job…');render();
 let chosen=null,origin='House waiter';
 if(enabled){
  try{
   const res=await fetch('./api/waiter',{method:'POST',headers:{'content-type':'application/json','x-demo-code':code},body:JSON.stringify({priority,options:eligible.slice(0,8).map(({id,kind,label})=>({id,kind,label}))}),signal:AbortSignal.timeout(22000)});
   const data=await res.json();
   if(!res.ok)throw Error();
   chosen=eligible.find(v=>v.id===data.job);
   if(!chosen)throw Error();
   origin=data.source==='openai'?'AI waiter':'Trigger.dev waiter';
  }catch{
   if(serial!==turn)return;
   bot('Live waiter unavailable. The house waiter can still help.');
   await wait(400);
  }
 }
 if(serial!==turn)return;
 eligible=jobs(room,'waiter').filter(j=>kind.includes(j.kind));
 if(chosen&&!eligible.some(v=>v.id===chosen.id))chosen=null;
 if(!chosen){chosen=taskPicker(eligible,priority);origin='House waiter';}
 if(!chosen){blocked.waiter=false;bot('That job is already handled.');render();return;}
 bot(origin+': '+verb(chosen)+'.');
 await go('waiter',chosen.spot,chosen.id,true);
}
function begin(index,resume=false){
 turn++;room=resume?structuredClone(progress.checkpoint):makeRoom(index);started=true;end=false;hover=null;clock=performance.now()-room.elapsed*1000;blocked={you:false,waiter:false};
 by('startOverlay').hidden=true;
 msg(resume?'Back on the floor.':'Greet the first guest at the door.');bot(enabled?'Live waiter ready.':'Pat is ready.');checkpoint();render();
}
function showMenu(){
 checkpoint();turn++;started=false;end=false;room=makeRoom();hover=null;blocked={you:false,waiter:false};
 by('overlayTitle').textContent='Open the café';by('overlayText').textContent='Seat guests, take their orders and serve before they walk out. Make coffee at the bar and pick up food at the pastry station.';
 by('start').textContent='Start shift';menu();by('startOverlay').hidden=false;render();
}
floor.addEventListener('click',e=>{
 const loc=e.target.closest('[data-x][data-z]');if(!loc)return;
 const spot=[Number(loc.dataset.x),Number(loc.dataset.z)];
 const job=jobs(room,'you').find(j=>near(j.spot,spot));
 go('you',spot,job?.id);
});
window.addEventListener('keydown',ev=>{
 if(!started||end||blocked.you||ev.target.closest('input,textarea,button,summary'))return;
 const dir=({arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1],arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0]})[ev.key.toLowerCase()];
 if(dir){ev.preventDefault();const pt=room.people.you.point.map((v,i)=>v+dir[i]);if(walkable(...pt))go('you',pt);return}
 if(ev.key==='Enter'){const j=jobs(room,'you').find(x=>near(x.spot,room.people.you.point));if(j){ev.preventDefault();go('you',j.spot,j.id)}}
});
by('start').addEventListener('click',()=>{begin(Number(shiftPick.value));by('feedback').setAttribute('tabindex','-1');by('feedback').focus({preventScroll:true});});
by('restart').addEventListener('click',showMenu);
by('resume').addEventListener('click',()=>{if(progress.checkpoint)begin(progress.checkpoint.shiftIndex,true)});
function soundLabel(){by('sound').textContent=progress.sound?'Sound on':'Sound off';by('sound').setAttribute('aria-pressed',String(progress.sound));}
by('sound').addEventListener('click',()=>{
 try{if(!audio)audio=new AudioContext();audio.resume().catch(()=>{});progress.sound=!progress.sound;soundLabel();save();tone([440,554]);}catch{}
});
menu();soundLabel();
by('waiterOrder').addEventListener('click',()=>callWaiter('orders'));
by('waiterDrink').addEventListener('click',()=>callWaiter('drinks'));
by('unlockForm').addEventListener('submit',e=>{e.preventDefault();code=by('presenter').value;by('presenter').value='';if(code){enabled=true;bot('Live waiter ready.');render()}});
fetch('./api/status',{signal:AbortSignal.timeout(3000)}).then(r=>r.json()).then(r=>{hasLive=Boolean(r.configured);render()}).catch(()=>{});
render();
