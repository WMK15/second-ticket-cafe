import {draw} from './diner-art.mjs';
import {MENU,SHIFTS} from './diner-menu.mjs';
import {shiftRoom,step,ticketList,startPrep,startWalk,callPickup,dispatchOptions,useDispatch} from './diner-service.mjs';
const $=id=>document.getElementById(id),floor=$('floor');
const KEY='second-ticket-barista-v1';
let data={unlocked:0,best:{},room:null,sound:false};
try{const saved=JSON.parse(localStorage.getItem(KEY));if(saved&&Number.isInteger(saved.unlocked)&&SHIFTS[saved.unlocked])data={...data,...saved};}catch{}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(data));}catch{}};
let room=shiftRoom(0),playing=false,clock=0,cursor=null,generation=0,audio,presenter='',lastModel=0,lastSet='',lastNotice='',lastVisual='',lastTickets='',lastTables='',lastStaff='';
const sec=n=>Math.max(0,Math.ceil(n)),fmt=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
const node=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el;};
const button=(text,fn)=>{const b=node('button',text);b.type='button';b.onclick=fn;return b;};
function tone(notes){
 if(!data.sound||!audio)return;
 for(let i=0;i<notes.length;i++){
  const o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime+i*.075;
  o.frequency.value=notes[i];v.gain.setValueAtTime(.04,t);v.gain.exponentialRampToValueAtTime(.001,t+.14);o.connect(v).connect(audio.destination);o.start(t);o.stop(t+.16);
 }
}
function picker(selected=data.unlocked){
 $('shiftPick').replaceChildren(...SHIFTS.map((s,i)=>{const o=node('option',(i+1)+'. '+s.name+(i>data.unlocked?' (locked)':''));o.value=i;o.disabled=i>data.unlocked;return o;}));
 $('shiftPick').value=selected;$('resume').hidden=!data.room;
 const b=data.best[selected];$('records').textContent=b?'Best on this browser: £'+b:'Earn £'+SHIFTS[selected].target+' to clear this shift.';
}
function menu(){
 if(playing){data.room=room;save();}
 playing=false;generation++;room=shiftRoom(0);
 $('overlayTitle').textContent='Open the café';
 $('overlayText').textContent='Pat and Sam handle the floor. Make what they bring you, then call a waiter to pick it up.';
 $('start').textContent='Start shift';$('startOverlay').hidden=false;picker();render();
}
function begin(index,resume=false){
 generation++;room=resume?structuredClone(data.room):shiftRoom(index);room.rankUntil=null;room.preferred=null;
 clock=performance.now()-room.elapsed*1000;playing=true;lastModel=-10;lastSet='';lastNotice='';cursor=null;
 if(data.sound){try{audio??=new AudioContext();audio.resume().catch(()=>{});}catch{}}
 $('startOverlay').hidden=true;data.room=room;save();render();$('feedback').focus({preventScroll:true});
}
function finish(){
 playing=false;generation++;const passed=room.earned>=room.shift.target,i=room.shiftIndex;
 if(passed){data.unlocked=Math.max(data.unlocked,Math.min(i+1,SHIFTS.length-1));data.best[i]=Math.max(data.best[i]??0,room.earned);}
 data.room=null;save();
 $('overlayTitle').textContent=passed?(i===SHIFTS.length-1?'All six shifts cleared':'Shift cleared'):'Try this shift again';
 const unserved=room.shift.orders.length-room.served-room.lost;
 $('overlayText').textContent='£'+room.earned+' earned / £'+room.shift.target+' target. '+room.served+' served, '+room.lost+' walked out'+(unserved?', '+unserved+' unserved':'')+'.';
 $('start').textContent=passed&&i<SHIFTS.length-1?'Start next shift':'Start shift';picker(passed?Math.min(i+1,SHIFTS.length-1):i);
 $('startOverlay').hidden=false;tone(passed?[440,554,659]:[330,220]);render();
}
function prep(g,i){
 if(startPrep(room,g.id,i)){lastTickets='';render();}
}
function tickets(){
 const list=ticketList(room);
 const k=JSON.stringify([playing,room.playerJob?.type,room.playerJob?.id,room.playerJob?.index,list.map(g=>[g.id,g.course,g.state,g.called,g.items.map(i=>i.state)])]);
 if(k===lastTickets){for(const g of list){const t=$('due'+g.id);if(t)t.textContent=sec(g.deadline-room.elapsed)+'s';}return;}
 lastTickets=k;
 $('actions').replaceChildren(...list.map((g,index)=>{
  const card=document.createElement('article');card.className='ticket';card.dataset.urgent=String(g.timed||index===0&&list.length>1);
  const title=node('h3',g.name),due=node('span',sec(g.deadline-room.elapsed)+'s');due.id='due'+g.id;title.append(due);
  const detail=node('p',(g.takeaway?'Takeaway':'Eat in, table '+g.table)+(g.course?' / Extra order':'')+(g.timed?' / In a rush':''));
  card.append(title,detail);
  if(g.state==='ticket')g.items.forEach((i,n)=>{
   if(i.state==='done'){card.append(node('p',MENU[i.id].name+' ready'));return;}
   const active=room.playerJob?.type==='prep'&&room.playerJob?.id===g.id&&room.playerJob.index===n;
   const b=button(active?'Making '+MENU[i.id].name:'Make '+MENU[i.id].name,()=>prep(g,n));
   b.disabled=!playing||room.playerJob?.type==='prep';card.append(b);
  });
  if(g.state==='ready'&&!g.called){
   const b=button('Call waiter for '+g.name,()=>{if(callPickup(room,g.id)){tone([587,740]);render();}});b.disabled=!playing;card.append(b);
  }
  if(g.called)card.append(node('p',g.state==='delivery'?'On the way':'Waiting at the pass'));
  return card;
 }));
}
function render(){
 const visual=JSON.stringify([room.people,room.tables,room.guests.map(g=>[g.id,g.state]),cursor]);if(visual!==lastVisual){draw(floor,room,cursor);lastVisual=visual;}
 $('shift').textContent=playing?(room.shiftIndex+1)+'. '+room.shift.name:room.closed?'Doors closed':'Before opening';
 $('timer').textContent=playing?fmt(sec(room.shift.seconds-room.elapsed))+' left':'';
 $('total').textContent=playing||room.closed?'£'+room.earned+' of £'+room.shift.target+' / '+room.served+' served':'';
 const pending=room.guests.filter(g=>['waiting','seating'].includes(g.state));
 $('queue').textContent=playing?pending.filter(g=>!g.takeaway).length+' waiting to sit / '+pending.filter(g=>g.takeaway).length+' takeaway':'Doors closed';
 $('delay').textContent=playing&&room.delays?room.delays+(room.delays===1?' aisle delay':' aisle delays'):'';
 const notice=playing||room.closed?room.notice:'Tickets appear when the waiters take orders.';
 if(notice!==lastNotice){$('feedback').textContent=notice;if(lastNotice&&playing)tone([392]);lastNotice=notice;}
 const ts=JSON.stringify(room.tables.map(t=>[t.phase,t.guest]));
 if(ts!==lastTables){lastTables=ts;$('tables').replaceChildren(...room.tables.map(t=>{const el=document.createElement('li');el.append(node('b',t.name),node('span',t.phase==='empty'?'Free':t.guest+(t.phase==='served'?' / Served':'')));return el;}));}
 const staff=JSON.stringify(['waiter','waiter2'].map(id=>room.people[id].job?.task));
 if(staff!==lastStaff){lastStaff=staff;$('waiterLog').replaceChildren(...['waiter','waiter2'].map(role=>{
  const w=room.people[role],job=w.job?.task;const label={seat:'Greeting',escort:'Seating a guest',take:'Taking an order',brief:'Bringing you a ticket',collect:'Picking up an order',deliver:'Delivering'}[job]||'On standby';
  return node('li',w.name+': '+label);
 }));}
 tickets();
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
 if(!playing)return;
 rank();const before=room.lastStep;step(room,(performance.now()-clock)/1000);
 if(room.closed){finish();return;}
 if(room.lastStep!==before)render();
 const now=Math.floor(room.elapsed);if(now!==lastSecond){lastSecond=now;if(now%3===0)save();}
},100);
floor.addEventListener('click',e=>{const loc=e.target.closest('[data-x][data-z]');if(loc&&playing){const spot=[Number(loc.dataset.x),Number(loc.dataset.z)];if(startWalk(room,spot)){cursor=spot;render();}}});
window.addEventListener('keydown',e=>{
 if(!playing||e.target.closest('input,select,button,summary'))return;
 const d=({arrowup:[0,-1],w:[0,-1],arrowdown:[0,1],s:[0,1],arrowleft:[-1,0],a:[-1,0],arrowright:[1,0],d:[1,0]})[e.key.toLowerCase()];
 if(d&&startWalk(room,room.people.you.point.map((v,i)=>v+d[i])))e.preventDefault();
});
$('start').onclick=()=>begin(Number($('shiftPick').value));$('resume').onclick=()=>{if(data.room)begin(data.room.shiftIndex,true);};
$('shiftPick').onchange=()=>{picker(Number($('shiftPick').value));$('start').textContent='Start shift';};
$('restart').onclick=menu;
function soundLabel(){$('sound').textContent=data.sound?'Sound on':'Sound off';$('sound').setAttribute('aria-pressed',String(data.sound));}
$('sound').onclick=()=>{try{audio??=new AudioContext();audio.resume().catch(()=>{});data.sound=!data.sound;soundLabel();save();tone([440,554]);}catch{}};
$('unlockForm').onsubmit=e=>{e.preventDefault();presenter=$('presenter').value;$('presenter').value='';if(presenter){$('unlock').open=false;$('dispatchSource').textContent='Live dispatch will be tried when tickets compete.';}};
fetch('./api/status',{signal:AbortSignal.timeout(3000)}).then(r=>r.json()).then(r=>{$('unlock').hidden=!r.configured;}).catch(()=>{});
picker();soundLabel();render();
