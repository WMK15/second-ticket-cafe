export const WIDTH=11, HEIGHT=8;
export const TABLES=[
 {id:'A',name:'Window',x:3,z:2,stand:[3,3],guest:'Nora',drink:'Espresso',color:'#99482e'},
 {id:'B',name:'Corner',x:7,z:2,stand:[7,3],guest:'Remy',drink:'Oat latte',color:'#437165'},
 {id:'C',name:'Booth',x:7,z:5,stand:[7,6],guest:'Inez',drink:'Iced coffee',color:'#a3693c'}
];
export const ENTRY=[1,6], BAR=[3,6], WAITER=[9,6];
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
export function makeRoom(){
 return {tables:TABLES.map(t=>({...t,phase:'empty',seatedBy:null,orderedBy:null,servedBy:null,sequence:null})),
  people:{you:{point:[2,5],drink:null,greeting:false},waiter:{point:[...WAITER],drink:null,greeting:false}},seq:0,served:0};
}
export function jobs(room,role){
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
