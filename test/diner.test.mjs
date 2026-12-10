import {test} from 'node:test';import assert from 'node:assert/strict';
import {makeRoom,path,BLOCKS,jobs,perform,taskPicker}from'../public/diner-engine.mjs';
const doJob=(r,who,id)=>{const j=jobs(r,who).find(v=>v.id===id);assert.ok(j,id);const p=path(r.people[who].point,j.spot);assert.ok(p);r.people[who].point=j.spot;return perform(r,who,id)};
test('paths route around blocked booth and never cross obstacles',()=>{
 const route=path([3,1],[3,3]);assert.ok(route.length>2);assert.ok(route.every(([x,y])=>!BLOCKS.has(x+','+y)));assert.equal(path([3,1],[3,2]),null);
});
test('guest visit requires walking, seating, order, brew and correct delivery',()=>{
 const r=makeRoom();assert.equal(perform(r,'you','greet'),null);doJob(r,'you','greet');doJob(r,'you','seat-A');doJob(r,'you','order-A');doJob(r,'you','brew-A');
 assert.ok(!jobs(r,'waiter').some(j=>j.id==='serve-A'));doJob(r,'you','serve-A');assert.equal(r.served,1);
});
test('the waiter picks a legal order and can carry its own drink',()=>{
 const r=makeRoom();doJob(r,'you','greet');doJob(r,'you','seat-B');assert.equal(taskPicker(jobs(r,'waiter'),'orders').id,'order-B');doJob(r,'waiter','order-B');doJob(r,'waiter','brew-B');doJob(r,'waiter','serve-B');assert.equal(r.tables[1].servedBy,'waiter');
});
test('all three tables are reachable, service resolves all tables once',()=>{
 const r=makeRoom();for(const t of r.tables){doJob(r,'you','greet');doJob(r,'you','seat-'+t.id);doJob(r,'you','order-'+t.id);doJob(r,'you','brew-'+t.id);doJob(r,'you','serve-'+t.id);}
 assert.equal(r.served,3);assert.equal(jobs(r,'you').length,0);
});
import {validJobs,pickJob,waiterRequest}from'../lib/waiter.mjs';
const opts={priority:'orders',options:[{id:'order-A',kind:'order',label:'Take order'},{id:'order-B',kind:'order',label:'Take second order'}]};
test('waiter policy limits the model to offered actions',async()=>{
 assert.equal(validJobs({priority:'orders',options:[{id:'delete-anything',kind:'order',label:'bad'}]}),null);
 const provider=async()=>Response.json({output:[{content:[{type:'output_text',text:'{"job":"order-B"}'}]}]});
 assert.deepEqual(await pickJob(opts,{key:'mock',provider}),{job:'order-B',source:'openai'});
 const wrong=async()=>Response.json({output:[{content:[{type:'output_text',text:'{"job":"order-C"}'}]}]});
 await assert.rejects(pickJob(opts,{key:'mock',provider:wrong}));
});
test('no key uses a checkable local choice, not an AI claim',async()=>{
 assert.deepEqual(await pickJob(opts,{key:''}),{job:'order-A',source:'trigger-rules'});
});
test('the public waiter endpoint stays locked without a presenter code',async()=>{
 const req=new Request('https://cafe.test/api/waiter',{method:'POST',body:JSON.stringify(opts)});
 assert.equal((await waiterRequest(req,{env:{OPENAI_API_KEY:'mock'}})).status,503);
 assert.equal((await waiterRequest(req,{env:{OPENAI_API_KEY:'mock',CAFE_DEMO_CODE:'demo'}})).status,403);
});
