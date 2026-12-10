import {test} from 'node:test';
import assert from 'node:assert/strict';
import {makeRoom,advance,jobs,perform,path,PASTRY,BAR} from '../public/diner-engine.mjs';
import {MENU,SHIFTS} from '../public/diner-menu.mjs';
import {validJobs} from '../lib/waiter.mjs';
const find=(room,role,kind)=>jobs(room,role).find(x=>x.kind===kind);
function act(room,role,job){
 assert.ok(job);
 const route=path(room.people[role].point,job.spot);
 assert.ok(route);
 advance(room,room.elapsed+(route.length*(role==='you'?.092:.128))+(job.duration??100)/1000);
 room.people[role].point=job.spot;
 assert.ok(perform(room,role,job.id));
}
test('each shift can be cleared before close using the actual walking and prep durations',()=>{
 for(const [i,shift] of SHIFTS.entries()){
  const room=makeRoom(i);
  for(let n=0;n<shift.orders.length;n++){
   advance(room,Math.max(n*shift.interval,room.elapsed));
   act(room,'you',find(room,'you','greet'));
   act(room,'you',find(room,'you','seat'));
   act(room,'you',find(room,'you','order'));
   for(const item of shift.orders[n]){
    const prep=find(room,'you','brew');
    assert.deepEqual(prep.spot,MENU[item].station==='coffee'?BAR:PASTRY);
    act(room,'you',prep);
    act(room,'you',find(room,'you','serve'));
   }
  }
  assert.ok(room.closed);
  assert.equal(room.served,shift.orders.length);
  assert.ok(room.earnings>=shift.target);
  assert.equal(room.lost,0);
 }
});
test('expiry clears a handed-off job without serving the next guest at the same table',()=>{
 const room=makeRoom(1);
 act(room,'you',find(room,'you','greet'));
 act(room,'you',find(room,'you','seat'));
 act(room,'waiter',find(room,'waiter','order'));
 act(room,'waiter',find(room,'waiter','brew'));
 const serve=find(room,'waiter','serve');
 advance(room,room.shift.patience+1);
 assert.equal(room.lost,1);
 assert.equal(room.people.waiter.drink,null);
 assert.equal(perform(room,'waiter',serve.id),null);
 assert.equal(room.earnings,0);
});
test('a mixed order only pays when both the bar and pastry items arrive',()=>{
 const room=makeRoom(1);
 for(const kind of ['greet','seat','order','brew','serve'])act(room,'you',find(room,'you',kind));
 assert.equal(room.earnings,0);
 const prep=find(room,'waiter','brew');
 assert.ok(validJobs({priority:'drinks',options:[prep]}));
 assert.deepEqual(prep.spot,PASTRY);
 act(room,'waiter',prep);
 act(room,'waiter',find(room,'waiter','serve'));
 assert.equal(room.earnings,10);
 assert.equal(room.served,1);
 const reopened=JSON.parse(JSON.stringify(room));advance(reopened,room.elapsed+5);
 assert.equal(reopened.tables[0].ticket,null);
});
