import{makeRoom,jobs,path,walkable,near,perform,taskPicker}from './diner-engine.mjs';
import{draw}from './diner-art.mjs';
const by=id=>document.getElementById(id),floor=by('floor');
let room=makeRoom(),started=false,blocked={you:false,waiter:false},hasLive=false,enabled=false,code='',turn=0,clock=0,hover=null,end=false,endSeconds=null;
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const msg=t=>by('feedback').textContent=t;
const bot=t=>by('waiterLog').textContent=t;
const safeKinds=['order','brew','serve'];
const verb=(job)=>({order:'Taking an order',brew:'Making a drink',serve:'Serving a drink'})[job.kind];
function fmt(sec){return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')}
function updater(){
 if(started&&!end)by('timer').textContent=fmt(Math.floor((performance.now()-clock)/1000));
}
setInterval(updater,250);
function render(){
 draw(floor,room,hover);
 by('shift').textContent=end?'Shift complete':started?'Open for service':'Before opening';
 by('total').textContent=room.served+' of '+room.tables.length+' guests served';
 by('held').textContent=room.people.you.drink?'Carrying: '+room.tables.find(t=>t.id===room.people.you.drink).drink:room.people.you.greeting?'Guest with you':'';
 const choices=by('actions');choices.replaceChildren();
 if(started&&!end)for(const job of jobs(room,'you')){
  const b=document.createElement('button');b.type='button';b.textContent=job.label;b.dataset.near=String(near(room.people.you.point,job.spot));
  b.disabled=blocked.you;b.addEventListener('click',()=>go('you',job.spot,job.id));choices.append(b);
 }
 by('tables').replaceChildren(...room.tables.map(t=>{
  const l=document.createElement('li'),b=document.createElement('b'),s=document.createElement('span');
  b.textContent='Table '+t.id+' / '+t.name;
  s.textContent=({empty:'Open',seated:'Ready to order',ordered:t.drink,carried:'On the way',served:'Served'})[t.phase];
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
  if(role==='waiter')await wait(320);else if(job.startsWith('brew'))await wait(480);
  if(serial!==turn)return;
  const result=perform(room,role,job);
  (role==='you'?msg:bot)(result||'Someone else handled this job.');
 }
 blocked[role]=false;
 if(room.served===room.tables.length){end=true;endSeconds=Math.floor((performance.now()-clock)/1000);by('timer').textContent=fmt(endSeconds);msg('All three guests were served. The café is closed.');}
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
   const res=await fetch('./api/waiter',{method:'POST',headers:{'content-type':'application/json','x-demo-code':code},body:JSON.stringify({priority,options:eligible.map(({id,kind,label})=>({id,kind,label}))}),signal:AbortSignal.timeout(22000)});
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
function begin(){
 turn++;room=makeRoom();started=true;end=false;endSeconds=null;hover=null;clock=performance.now();blocked={you:false,waiter:false};
 by('startOverlay').hidden=true;by('timer').textContent='0:00';
 msg('Greet the guest at the door to seat them.');bot(enabled?'Live waiter ready.':'House waiter ready.');render();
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
by('start').addEventListener('click',()=>{begin();by('feedback').setAttribute('tabindex','-1');by('feedback').focus({preventScroll:true});});
by('restart').addEventListener('click',begin);
by('waiterOrder').addEventListener('click',()=>callWaiter('orders'));
by('waiterDrink').addEventListener('click',()=>callWaiter('drinks'));
by('unlockForm').addEventListener('submit',e=>{e.preventDefault();code=by('presenter').value;by('presenter').value='';if(code){enabled=true;bot('Live waiter ready.');render()}});
fetch('./api/status',{signal:AbortSignal.timeout(3000)}).then(r=>r.json()).then(r=>{hasLive=Boolean(r.configured);render()}).catch(()=>{});
render();
