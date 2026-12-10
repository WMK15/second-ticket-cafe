import {TABLES,walkable} from './diner-engine.mjs';
import {MENU,SHIFTS} from './diner-menu.mjs';

export const PASS=[4,6], ENTRY=[10,1], PICKUP=[10,3], ORDER_POINT=[2,6];
export const STATIONS={coffee:{name:'Espresso machine',spot:[2,7]},pastry:{name:'Pastry oven',spot:[5,7]}};
export const behindCounter=([x,z])=>Number.isInteger(x)&&x>=2&&x<=5&&z===7;
export function restoreCounter(room){
 for(const t of SERVICE_TABLES)if(!room.tables.some(p=>p.id===t.id))room.tables.push({...t,phase:'empty',guest:null});
 const old=room.playerJob;
 room.stationJobs??={coffee:null,pastry:null};
 if(old?.type==='prep'){
  const id=old.recipeId||room.guests.find(g=>g.id===old.id)?.items[old.index]?.id;
  if(id&&MENU[id]){
   const station=MENU[id].station;room.stationJobs[station]??={...old,recipeId:old.recipeId||null};
   room.playerJob=old.finish==null?{type:'walk',spot:STATIONS[station].spot}:null;
  }else room.playerJob=null;
 }
 if(!behindCounter(room.people.you.point)){room.people.you.point=[3,7];room.playerJob=null;}
 return room;
}
const HOME=[[9,6],[9,5]], TAKEAWAY=[1,4,7], ADD_MORE=[2,5];
export const SERVICE_TABLES=[...TABLES,
 {id:'D',name:'Middle',x:5,z:2,stand:[5,3],color:'#af6d51'},
 {id:'E',name:'Entrance',x:9,z:3,stand:[9,4],color:'#5b7c7d'}
];
const floorOpen=(x,z)=>walkable(x,z)&&!SERVICE_TABLES.some(t=>t.x===x&&t.z===z);
const NAMES=['Nora','Remy','Inez','Mina','Owen','Jules','Ari','Robin'];
const key=([x,z])=>x+','+z;
export function route(start,target,occupied=[]){
 if(!floorOpen(...target)||occupied.some(p=>key(p)===key(target)))return null;
 const q=[[start,[]]],seen=new Set([key(start),...occupied.map(key)]);
 for(const [p,steps] of q){
  if(key(p)===key(target))return steps;
  for(const d of [[1,0],[0,1],[-1,0],[0,-1]]){
   const next=p.map((n,i)=>n+d[i]),k=key(next);
   if(!seen.has(k)&&floorOpen(...next)){seen.add(k);q.push([next,[...steps,next]]);}
  }
 }
 return null;
}
export function shiftRoom(i){
 return {shiftIndex:i,shift:SHIFTS[i],tables:SERVICE_TABLES.map(t=>({...t,phase:'empty',guest:null})),people:{
  you:{point:[3,7],drink:null},waiter:{name:'Pat',point:HOME[0],job:null},waiter2:{name:'Sam',point:HOME[1],job:null}}, guests:[], next:0, elapsed:0, earned:0, served:0, lost:0, delays:0, closed:false, notice:'Give the waiters a moment to open their first ticket.', notes:[],playerJob:null,stationJobs:{coffee:null,pastry:null}, lastStep:0};
}
export function occupied(room,role){return Object.entries(room.people).filter(([id])=>id!==role).map(([,a])=>a.point)}
const guestBy=(r,id)=>r.guests.find(g=>g.id===id);
const terminal=g=>['gone','paid'].includes(g.state);
export function ticketList(room){
 return room.guests.filter(g=>['ticket','ready','delivery'].includes(g.state)).sort((a,b)=>slack(a,room)-slack(b,room)||a.id-b.id);
}
function slack(g,room){
 const prep=g.items.filter(i=>i.state!=='done').reduce((n,i)=>n+MENU[i.id].ms/1000,0);
 return g.deadline-room.elapsed-prep-(g.takeaway?1:3);
}
function tableFor(room,g){return room.tables.find(t=>t.id===g.table)}
function tell(room,text){room.notice=text;room.notes.unshift(text);room.notes=room.notes.slice(0,3)}
function clearTable(room,g){
 const t=tableFor(room,g);
 if(t?.guest===g.name){t.phase='empty';t.guest=null;}
}
function createGuest(room,id){
 const takeaway=TAKEAWAY.includes(id),arrival=id*room.shift.interval+(id%3===2?-Math.min(3,room.shift.interval*.4):0);
 const timed=id%3===1&&room.shiftIndex>0;
 const patience=room.shift.patience+(takeaway?-9:0)+(timed?-14:0);
 return {id,name:NAMES[id],takeaway,timed,arrival,deadline:arrival+patience,state:'waiting',table:null,course:0,items:room.shift.orders[id].map(id=>({id,state:'new'})),earnings:0,called:false,requestedAt:null,waiterId:null};
}
function payAndMaybeMore(room,g){
 const worth=g.items.reduce((n,i)=>n+MENU[i.id].price,0);
 room.earned+=worth;g.earnings+=worth;
 if(!g.takeaway&&room.shiftIndex>0&&ADD_MORE.includes(g.id)&&!g.course&&room.elapsed+16<room.shift.seconds){
  g.course++;g.state='extra';g.extraAt=room.elapsed+2;g.deadline=room.elapsed+Math.round(room.shift.patience*.7);
  g.items=[{id:g.id===2?'bun':'latte',state:'new'}];g.called=false;g.waiterId=null;tableFor(room,g).phase='seated';
  tell(room,g.name+' paid and would like one more thing.');return;
 }
 room.served++;g.state='paid';g.clearAt=room.elapsed+2;g.waiterId=null;
 const t=tableFor(room,g);if(t)t.phase='served';
 tell(room,g.name+(g.takeaway?' collected their takeaway.':' was served.'));
}
function candidates(room){
 const firstTable=room.tables.find(t=>t.phase==='empty'&&!room.guests.some(g=>g.table===t.id&&g.state==='seating'));
 return room.guests.flatMap(g=>{
  if(g.waiterId||terminal(g))return [];
  const t=tableFor(room,g);
  if(g.state==='ready'&&g.called)return [{g,task:'collect',spot:PASS,rank:slack(g,room)-8}];
  if(g.state==='seated'||g.state==='extra'&&room.elapsed>=g.extraAt)return [{g,task:'take',spot:t.stand,rank:slack(g,room)}];
  if(g.state==='waiting'&&(g.takeaway||firstTable))return [{g,task:g.takeaway?'take':'seat',spot:g.takeaway?PICKUP:ENTRY,table:firstTable?.id,rank:slack(g,room)+(g.takeaway?0:3)}];
  return [];
 }).sort((a,b)=>a.rank-b.rank||a.g.id-b.g.id);
}
// A bounded, name-free snapshot for a future server-mediated dispatch call.
// It is not sent by the production game.
export function dispatchSnapshot(room,{waiter,decisionId,revision,expiresAt}){
 const actor=room.people[waiter];
 const options=room.closed||!['waiter','waiter2'].includes(waiter)||!actor||actor.job?[]:candidates(room).flatMap(c=>{
  const first=route(actor.point,c.spot,occupied(room,waiter));
  if(!first)return [];
  const table=c.g.takeaway?null:(c.g.table||c.table);
  const delivery=c.g.takeaway?PICKUP:room.tables.find(t=>t.id===table)?.stand;
  const second=delivery&&route(c.spot,delivery);
  if(!second)return [];
  return [{id:c.task+'-'+c.g.id,kind:c.task,guest:c.g.id,table,service:c.g.takeaway?'takeaway':'eat-in',
   patienceMs:Math.max(0,Math.round((c.g.deadline-room.elapsed)*1000)),
   prepMs:c.g.items.filter(i=>i.state!=='done').reduce((total,i)=>total+MENU[i.id].ms,0),
   walkMs:(first.length+second.length)*130}];
 }).slice(0,8);
 return {schemaVersion:1,waiter,decisionId,revision,expiresAt,options};
}
export function dispatchOptions(room){
 return candidates(room).filter(c=>c.task!=='collect').slice(0,8).map(c=>({id:'order-'+(c.g.table||'A')+'-'+c.g.id,kind:'order',label:c.g.name+' '+(c.g.takeaway?'takeaway':'eat-in')+', '+Math.max(0,Math.round(c.g.deadline-room.elapsed))+' seconds left'}));
}
export function useDispatch(room,id){
 if(dispatchOptions(room).some(o=>o.id===id))room.preferred=id;
}
function assign(room,role){
 const actor=room.people[role],choices=candidates(room).filter(c=>!room.rankUntil||room.elapsed>=room.rankUntil||c.task==='collect');
 const walkableJobs=choices.filter(c=>route(actor.point,c.spot,occupied(room,role)));
 const first=walkableJobs[0];
 const blockedPickup=choices.some(c=>c.task==='collect'&&!walkableJobs.includes(c));
 if(blockedPickup&&!room.passBlocked){room.passBlocked=true;room.delays++;tell(room,'The pickup aisle is busy. A waiter will collect as soon as it clears.');}
 const preferred=walkableJobs.find(c=>'order-'+(c.g.table||'A')+'-'+c.g.id===room.preferred&&c.rank<=(first?.rank??0)+12);
 const c=first?.task==='collect'?first:preferred??first;
 if(!c)return;
 const g=c.g;g.waiterId=role;
 if(c===preferred)room.preferred=null;
 if(c.task==='seat'){g.table=c.table;g.state='seating';}
 actor.job={task:c.task,id:g.id,spot:c.spot,readyAt:0};
}
function arrive(room,role,actor,g){
 switch(actor.job.task){
  case 'seat': actor.job={...actor.job,task:'escort',spot:tableFor(room,g).stand};return;
  case 'escort': {
   const t=tableFor(room,g);t.guest=g.name;t.phase='seated';g.state='seated';
   actor.job={...actor.job,task:'take',readyAt:room.elapsed+.45};return;
  }
  case 'take': actor.job={...actor.job,task:'brief',spot:ORDER_POINT,readyAt:0};g.state='briefing';return;
  case 'brief': {
   g.state='ticket';g.waiterId=null;actor.job=null;
   const detail=g.items.map(i=>MENU[i.id].name).join(' and ');
   tell(room,actor.name+': '+detail+' for '+g.name+(g.takeaway?', takeaway.':'.'));return;
  }
  case 'collect': g.state='delivery';actor.drink=g.id+1;actor.job={...actor.job,task:'deliver',spot:g.takeaway?PICKUP:tableFor(room,g).stand};return;
  case 'deliver': actor.drink=null;actor.job=null;payAndMaybeMore(room,g);return;
 }
}
function walkStaff(room,role){
 const actor=room.people[role],j=actor.job;
 if(j){
  const g=guestBy(room,j.id);
  if(!g||terminal(g)){actor.job=null;actor.drink=null;return;}
  if(key(actor.point)===key(j.spot)){
   if(room.elapsed>=j.readyAt)arrive(room,role,actor,g);
   return;
  }
  const steps=route(actor.point,j.spot,occupied(room,role));
  if(steps?.length){actor.point=steps[0];actor.stuck=0;return;}
  actor.stuck=(actor.stuck||0)+1;
  if(actor.stuck===8){room.delays++;tell(room,actor.name+' is waiting for a clear aisle.');}
  return;
 }
 assign(room,role);if(actor.job)return;
 const home=HOME[role==='waiter'?0:1],steps=route(actor.point,home,occupied(room,role));
 if(steps?.length)actor.point=steps[0];
}
export function prepOptions(room){
 return ticketList(room).filter(g=>g.state==='ticket').flatMap(g=>g.items.flatMap((i,n)=>i.state==='new'?[{guest:g,item:i,index:n,recipe:MENU[i.id]}]:[]));
}
function jobRecipe(room,job){
 if(job.recipeId)return MENU[job.recipeId];
 const item=guestBy(room,job.id)?.items[job.index];return item&&MENU[item.id];
}
function armStation(room,recipe,job){
 if(room.closed||room.stationJobs[recipe.station])return false;
 room.stationJobs[recipe.station]={...job,finish:null};
 return visitStation(room,recipe.station);
}
export function startPrep(room,id,index){
 const option=prepOptions(room).find(o=>o.guest.id===id&&o.index===index);
 return !!option&&armStation(room,option.recipe,{id,index});
}
export function startRecipe(room,recipeId){
 const recipe=Object.hasOwn(MENU,recipeId)&&MENU[recipeId];
 return !!recipe&&armStation(room,recipe,{recipeId});
}
export function startWalk(room,spot){
 if(!room.closed&&behindCounter(spot)){room.playerJob={type:'walk',spot};return true;}
 return false;
}
export function visitStation(room,station){
 return Object.hasOwn(STATIONS,station)&&startWalk(room,STATIONS[station].spot);
}
export function prepClock(room,station=null){
 const id=station??Object.keys(STATIONS).find(id=>room.stationJobs[id]);
 const j=id&&room.stationJobs[id];if(!j)return null;
 const g=guestBy(room,j.id),recipe=jobRecipe(room,j);
 if(!recipe||g&&terminal(g))return null;
 const full=recipe.ms/1000;
 const remaining=j.finish==null?full:Math.max(0,j.finish-room.elapsed);
 return {recipe,guest:g?.name,full,remaining,walking:j.finish==null,station:id};
}
export function callPickup(room,id){
 const g=guestBy(room,id);
 if(room.closed||g?.state!=='ready'||g.called)return false;
 g.called=true;g.requestedAt=room.elapsed;tell(room,g.name+'’s order is at the pass. A waiter will collect it.');return true;
}
function walkPlayer(room){
 const job=room.playerJob;if(!job)return;
 const player=room.people.you;
 const dx=Math.sign(job.spot[0]-player.point[0]);
 if(dx){const next=[player.point[0]+dx,7];if(behindCounter(next))player.point=next;}
 if(key(player.point)===key(job.spot))room.playerJob=null;
}
function stepMachines(room){
 for(const [station,definition] of Object.entries(STATIONS)){
  const j=room.stationJobs[station];if(!j)continue;
  const initial=guestBy(room,j.id),recipe=jobRecipe(room,j);
  if(!recipe||initial&&terminal(initial)){room.stationJobs[station]=null;continue;}
  if(j.finish==null){
   if(key(room.people.you.point)===key(definition.spot)){j.startedAt=room.elapsed;j.finish=room.elapsed+recipe.ms/1000;}
   continue;
  }
  if(room.elapsed<j.finish)continue;
  room.stationJobs[station]=null;
  const item=initial?.items[j.index];
  const match=j.recipeId?prepOptions(room).find(o=>o.item.id===j.recipeId):item?.state==='new'?{guest:initial,item}:null;
  if(!match){tell(room,'No ticket needed '+recipe.name.toLowerCase()+'.');continue;}
  const g=match.guest;match.item.state='done';
  if(g.items.every(i=>i.state==='done')){g.state='ready';tell(room,g.name+'’s order is ready. Call a waiter.');}
  else tell(room,recipe.name+' is ready. Finish the rest of '+g.name+'’s order.');
 }
}
// Fixed steps make arrivals, collisions and time limits agree across frame rates.
export function step(room,seconds){
 if(room.closed)return;
 while(!room.closed&&room.lastStep+.13<=seconds){
  room.lastStep+=.13;room.elapsed=room.lastStep;
  while(room.next<room.shift.orders.length){
   const g=createGuest(room,room.next);
   if(g.arrival>room.elapsed)break;
   room.guests.push(g);room.next++;
  }
  for(const g of room.guests){
   if(g.state==='paid'&&room.elapsed>=g.clearAt){clearTable(room,g);continue;}
   if(terminal(g)||room.elapsed<g.deadline)continue;
   g.state='gone';clearTable(room,g);room.lost++;tell(room,g.name+' got tired of waiting and left.');
  }
  walkPlayer(room);stepMachines(room);
  if(!Object.entries(room.people).some(([id,a])=>id!=='you'&&key(a.point)===key(PASS)))room.passBlocked=false;
  const roles=Math.round(room.lastStep/.13)%2?['waiter','waiter2']:['waiter2','waiter'];
  for(const role of roles)walkStaff(room,role);
  if(room.elapsed>=room.shift.seconds||room.served+room.lost===room.shift.orders.length)room.closed=true;
 }
}
