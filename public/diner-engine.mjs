import {MENU,SHIFTS,ticket} from './diner-menu.mjs';
export const WIDTH=11, HEIGHT=8;
export const TABLES=[
 {id:'A',name:'Window',x:3,z:2,stand:[3,3],guest:'Nora',drink:'Espresso',color:'#99482e'},
 {id:'B',name:'Corner',x:7,z:2,stand:[7,3],guest:'Remy',drink:'Oat latte',color:'#437165'},
 {id:'C',name:'Booth',x:7,z:5,stand:[7,6],guest:'Inez',drink:'Iced coffee',color:'#a3693c'}
];
export const ENTRY=[1,6], BAR=[3,6], PASTRY=[5,6], WAITER=[9,6];
export const BLOCKS=new Set(['3,2','7,2','7,5','1,7','2,7','3,7','4,7','5,7','8,1','9,1','0,1','0,2']);
const key=([x,z])=>x+','+z;
export const near=(a,b)=>Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])===0;
export function walkable(x,z){return x>=0&&z>=0&&x<WIDTH&&z<HEIGHT&&!BLOCKS.has(key([x,z]))}
export function path(a,b){
 if(!walkable(...b)||!walkable(...a))return null;
 const queue=[a],prev=new Map([[key(a),null]]);
 while(queue.length){
  const p=queue.shift();if(near(p,b)){
   const result=[];let v=p;while(prev.get(key(v))){result.unshift(v);v=prev.get(key(v));}return result;
  }
  for(const [dx,dz] of [[1,0],[-1,0],[0,-1],[0,1]]){const n=[p[0]+dx,p[1]+dz];if(walkable(...n)&&!prev.has(key(n))){prev.set(key(n),p);queue.push(n);}}
 }
 return null
}
export function makeRoom(shiftIndex=null){
 const room={tables:TABLES.map(t=>({...t,phase:'empty',seatedBy:null,orderedBy:null,servedBy:null,sequence:null})),
  people:{you:{point:[2,5],drink:null,greeting:false},waiter:{point:[...WAITER],drink:null,greeting:false}},seq:0,served:0};
 if(shiftIndex!==null){
  const shift=SHIFTS[shiftIndex];
  Object.assign(room,{shiftIndex,shift,elapsed:0,earnings:0,lost:0,next:0,queue:[],closed:false});
  advance(room,0);
 }
 return room;
}
export function advance(room,elapsed){
 if(!room.shift||room.closed)return;
 room.elapsed=Math.min(room.shift.seconds,Math.max(elapsed,room.elapsed));
 while(room.next<room.shift.orders.length&&room.next*room.shift.interval<=room.elapsed){
  room.queue.push(ticket(room.shift,room.next,room.next*room.shift.interval));room.next++;
 }
 const expired=t=>t.deadline<=room.elapsed;
 room.queue=room.queue.filter(t=>{if(expired(t)){room.lost++;return false}return true});
 const you=room.people.you;
 if(you.greeting&&expired(you.greeting)){you.greeting=false;room.lost++;}
 for(const t of room.tables){
  if(!t.ticket)continue;
  if(t.phase==='served'&&room.elapsed>=t.clearAt){t.phase='empty';t.ticket=null;continue;}
  if(t.phase==='served'||!expired(t.ticket))continue;
  for(const actor of Object.values(room.people))if(actor.drink===t.id)actor.drink=null;
  t.phase='empty';t.ticket=null;room.lost++;
 }
 if(room.elapsed>=room.shift.seconds||room.served+room.lost===room.shift.orders.length)room.closed=true;
}
function campaignJobs(room,role){
 if(room.closed)return [];
 const actor=room.people[role], all=[];
 if(role==='you'&&room.queue.length&&!actor.greeting&&!actor.drink&&room.tables.some(t=>t.phase==='empty'))
  all.push({id:'greet',kind:'greet',spot:ENTRY,label:'Greet '+room.queue[0].name});
 for(const t of room.tables){
  if(role==='you'&&actor.greeting&&t.phase==='empty')all.push({id:'seat-'+t.id,kind:'seat',table:t.id,spot:t.stand,label:'Seat '+actor.greeting.name+' at '+t.name});
  if(!t.ticket||t.phase==='served')continue;
  const base=t.id+'-'+t.ticket.id;
  if(actor.drink===t.id&&t.ticket.items[actor.item]?.phase==='carried')all.push({id:'serve-'+base+'-'+actor.item,kind:'serve',table:t.id,item:actor.item,spot:t.stand,label:'Serve '+t.guest});
  if(actor.drink||actor.greeting)continue;
  if(t.phase==='seated')all.push({id:'order-'+base,kind:'order',table:t.id,spot:t.stand,label:'Take '+t.guest+'’s order'});
  if(t.phase==='ordered')t.ticket.items.forEach((item,i)=>{
   if(item.phase!=='ordered')return;
   const recipe=MENU[item.id];
   all.push({id:'brew-'+base+'-'+i,kind:'brew',table:t.id,item:i,spot:recipe.station==='coffee'?BAR:PASTRY,duration:recipe.ms,label:'Make '+recipe.name+' for '+t.guest});
  });
 }
 return all;
}
function campaignPerform(room,role,id){
 const j=campaignJobs(room,role).find(j=>j.id===id),a=room.people[role];
 if(!j||!near(a.point,j.spot))return null;
 const t=room.tables.find(t=>t.id===j.table);
 if(j.kind==='greet'){a.greeting=room.queue.shift();return 'Choose a free table for '+a.greeting.name+'.'}
 if(j.kind==='seat'){t.ticket=a.greeting;t.guest=t.ticket.name;t.phase='seated';a.greeting=false;return t.guest+' is ready to order.'}
 if(j.kind==='order'){t.phase='ordered';return t.guest+' ordered '+t.ticket.items.map(item=>MENU[item.id].name.toLowerCase()).join(' and ')+'.'}
 const item=t.ticket.items[j.item];
 if(j.kind==='brew'){item.phase='carried';a.drink=t.id;a.item=j.item;return MENU[item.id].name+' is ready.'}
 if(j.kind==='serve'){
  item.phase='served';a.drink=null;a.item=null;
  if(t.ticket.items.some(i=>i.phase!=='served'))return 'One item served. '+t.guest+' is waiting for the rest.';
  t.phase='served';t.clearAt=room.elapsed+4;room.served++;
  room.earnings+=t.ticket.items.reduce((sum,i)=>sum+MENU[i.id].price,0);
  if(room.served+room.lost===room.shift.orders.length)room.closed=true;
  return t.guest+' paid for their order.';
 }
 return null;
}

export function jobs(room,role){
 if(room.shift)return campaignJobs(room,role);
 const a=room.people[role];const all=[];
 const waiting=room.tables.filter(t=>t.phase==='empty').length;
 if(role==='you'&&waiting&&!a.greeting&&!a.drink)all.push({id:'greet',kind:'greet',spot:ENTRY,label:'Greet the next guest'});
 for(const t of room.tables){
  if(role==='you'&&a.greeting&&t.phase==='empty')all.push({id:'seat-'+t.id,kind:'seat',table:t.id,spot:t.stand,label:'Seat guest at '+t.name});
  if(!a.drink&&t.phase==='seated')all.push({id:'order-'+t.id,kind:'order',table:t.id,spot:t.stand,label:'Take '+t.guest+'’s order'});
  if(t.phase==='carried'&&a.drink===t.id)all.push({id:'serve-'+t.id,kind:'serve',table:t.id,spot:t.stand,label:'Serve '+t.guest});
 }
 if(!a.drink){
  const n=room.tables.filter(t=>t.phase==='ordered').sort((a,b)=>a.sequence-b.sequence)[0];
  if(n)all.push({id:'brew-'+n.id,kind:'brew',table:n.id,spot:BAR,label:'Make '+n.drink+' for '+n.guest});
 }
 return all
}
export function perform(room,role,id){
 if(room.shift)return campaignPerform(room,role,id);
 const a=room.people[role],j=jobs(room,role).find(x=>x.id===id);
 if(!j||!near(a.point,j.spot))return null;
 const t=room.tables.find(t=>t.id===j.table);
 if(j.kind==='greet'){a.greeting=true;return 'A guest is ready to be seated. Choose an empty table.';}
 if(j.kind==='seat'){a.greeting=false;t.phase='seated';t.seatedBy=role;return t.guest+' is seated at '+t.name+'.';}
 if(j.kind==='order'){t.phase='ordered';t.orderedBy=role;t.sequence=++room.seq;return t.guest+' ordered '+t.drink.toLowerCase()+'.';}
 if(j.kind==='brew'){t.phase='carried';a.drink=t.id;return t.drink+' is ready. Take it to '+t.guest+'.';}
 if(j.kind==='serve'){t.phase='served';t.servedBy=role;a.drink=null;room.served++;return t.guest+' was served.';}
 return null;
}
export function taskPicker(options,priority){
 const kinds=priority==='orders'?['order','serve','brew']:priority==='drinks'?['serve','brew','order']:['serve','brew','order'];
 for(const k of kinds){const found=options.find(o=>o.kind===k);if(found)return found}
 return null;
}
