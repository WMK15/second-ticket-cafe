import {test} from 'node:test';
import assert from 'node:assert/strict';
import {shiftRoom,step,ticketList,startPrep,startWalk,callPickup,dispatchOptions,PASS,behindCounter,prepClock,STATIONS} from '../public/diner-service.mjs';
import {validJobs} from '../lib/waiter.mjs';
function through(room,target){for(let t=room.elapsed+.14;t<=target;t+=.14)step(room,t);}
test('two autonomous waiters can clear every shift, including timed and extra orders',()=>{
 for(let i=0;i<6;i++){
  const r=shiftRoom(i);let extra=false,takeaway=false,timed=false;
  for(let t=.14;t<r.shift.seconds+1&&!r.closed;t+=.14){
   step(r,t);
   assert.equal(new Set(Object.values(r.people).map(x=>x.point.join(','))).size,3);
   for(const g of ticketList(r)){
    extra||=g.course>0;takeaway||=g.takeaway;timed||=g.timed;
    if(g.state==='ready'){callPickup(r,g.id);continue;}
    const n=g.items.findIndex(x=>x.state==='new');
    if(n>=0&&!r.playerJob)startPrep(r,g.id,n);
   }
  }
  assert.ok(r.closed);
  assert.ok(r.earned>=r.shift.target,JSON.stringify({shift:i,earned:r.earned,expected:r.shift.target,guests:r.guests.map(g=>[g.name,g.state,g.course]),staff:r.people}));
  assert.equal(r.lost,0);
  assert.ok(takeaway);
  if(i>0)assert.ok(extra&&timed);
 }
});
test('the barista stays behind the counter and preparation has a real countdown',()=>{
 const r=shiftRoom(0);through(r,7);const [g]=ticketList(r);
 assert.equal(g.name,'Nora');assert.equal(g.state,'ticket');
 assert.equal(r.tables[0].guest,'Nora');
 assert.equal(callPickup(r,g.id),false);
 assert.equal(startWalk(r,PASS),false);
 assert.ok(behindCounter(r.people.you.point));
 assert.ok(startPrep(r,g.id,0));
 assert.equal(prepClock(r).walking,true);
 const before=r.elapsed;
 for(let t=before+.14;t<before+1;t+=.14)step(r,t);
 assert.deepEqual(r.people.you.point,STATIONS.coffee.spot);
 assert.ok(prepClock(r).remaining<prepClock(r).full&&prepClock(r).remaining>0);
 assert.equal(callPickup(r,g.id),false);
 through(r,12);
 assert.equal(g.state,'ready');assert.equal(prepClock(r),null);assert.equal(r.earned,0);
 assert.ok(callPickup(r,g.id));assert.equal(callPickup(r,g.id),false);through(r,20);
 assert.equal(r.earned,4);
});
test('a neglected order expires, releases its table, and never generates earnings',()=>{
 const r=shiftRoom(1);through(r,70);
 const g=r.guests[0];assert.equal(g.state,'gone');
 assert.equal(r.earned,0);assert.ok(r.lost>0);
 assert.equal(startPrep(r,g.id,0),false);
});
test('competing queued tickets are ranked by remaining slack, with validated model options',()=>{
 const r=shiftRoom(1);r.rankUntil=40;through(r,35);
 const actions=dispatchOptions(r);
 assert.ok(actions.length>=2);
 assert.equal(actions[0].label.startsWith('Remy takeaway'),true);
 assert.ok(validJobs({priority:'orders',options:actions}));
});
test('the barista controller has a unique element for each UI hook',async()=>{
 const {readFile}=await import('node:fs/promises');
 const html=await readFile(new URL('../public/index.html',import.meta.url),'utf8');
 const controller=await readFile(new URL('../public/barista.mjs',import.meta.url),'utf8');
 const ids=[...html.matchAll(/<[a-z][^>]*?\bid="([^"]+)"/g)].map(m=>m[1]);
 for(const [,id] of controller.matchAll(/\$\('([^']+)'\)/g))assert.equal(ids.filter(x=>x===id).length,1,id);
});
test('the counter occludes public-side staff along its full width, not the barista',async()=>{
 const {draw}=await import('../public/diner-art.mjs');
 const svg={innerHTML:''},r=shiftRoom(0);
 r.people.you.point=[2,7];r.people.waiter.point=[5,6];r.people.waiter2.point=[1,6];
 draw(svg,r,null);
 const layer=id=>svg.innerHTML.indexOf('data-sprite="'+id+'"');
 const counter=layer('counter');
 assert.ok(counter>layer('waiter')&&layer('waiter')>0);
 assert.ok(counter>layer('waiter2')&&layer('waiter2')>0);
 assert.ok(layer('you')>counter);
});
test('recipes are chosen without customer IDs; an unclaimed item is wasted',async()=>{
 const {startRecipe,SERVICE_TABLES}=await import('../public/diner-service.mjs');
 const r=shiftRoom(0);through(r,7);assert.equal(r.tables.length,5);assert.equal(SERVICE_TABLES.length,5);
 assert.equal(startRecipe(r,'__proto__'),false);
 assert.equal(startRecipe(r,'bun'),true);through(r,12);
 assert.ok(r.notes.some(n=>n.includes('No ticket needed')));assert.equal(r.earned,0);
 assert.equal(startRecipe(r,'espresso'),true);through(r,17);
 assert.equal(ticketList(r).find(g=>g.name==='Nora')?.state,'ready');
});
test('the opening shift introduces all three guests by 16 seconds and later rushes arrive faster',()=>{
 const opening=shiftRoom(0);
 step(opening,9.5);assert.equal(opening.next,2);
 step(opening,16);assert.equal(opening.next,3);
 assert.ok(shiftRoom(5).shift.interval<opening.shift.interval);
});
test('clicking a station redirects the player while both independent timers keep running',async()=>{
 const {startRecipe,visitStation}=await import('../public/diner-service.mjs');
 const room=shiftRoom(0);
 through(room,11);
 assert.ok(visitStation(room,'coffee'));through(room,11.6);
 assert.deepEqual(room.people.you.point,STATIONS.coffee.spot);
 assert.ok(startRecipe(room,'espresso'));
 through(room,12.0);
 const first=prepClock(room,'coffee');
 assert.ok(first&&!first.walking);
 assert.equal(startRecipe(room,'latte'),false);
 assert.ok(visitStation(room,'pastry'));through(room,12.65);
 assert.deepEqual(room.people.you.point,STATIONS.pastry.spot);
 assert.ok(startRecipe(room,'croissant'));through(room,13.1);
 assert.ok(prepClock(room,'coffee').remaining<first.remaining);
 assert.equal(prepClock(room,'pastry').walking,false);
 assert.equal(prepClock(room,'coffee').walking,false);
 through(room,15.7);assert.equal(prepClock(room,'coffee'),null);assert.equal(prepClock(room,'pastry'),null);
 assert.equal(room.guests.find(g=>g.name==='Nora').state,'ready');
 assert.equal(room.guests.find(g=>g.name==='Remy').state,'ready');
});
test('an old in-progress preparation migrates to its own machine',async()=>{
 const {restoreCounter}=await import('../public/diner-service.mjs');
 const room=shiftRoom(0);through(room,7);delete room.stationJobs;
 room.playerJob={type:'prep',recipeId:'espresso',spot:STATIONS.coffee.spot,finish:8};
 restoreCounter(room);
 assert.ok(prepClock(room,'coffee'));assert.equal(room.playerJob,null);
 through(room,9);assert.equal(room.guests[0].state,'ready');
});
