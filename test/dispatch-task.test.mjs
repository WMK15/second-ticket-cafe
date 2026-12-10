import {test} from 'node:test';
import assert from 'node:assert/strict';
import {dispatchSnapshot,shiftRoom,step} from '../public/diner-service.mjs';
import {rankDispatch,validateDispatch} from '../lib/dispatch-task.mjs';
const payload=options=>({schemaVersion:1,waiter:'waiter',decisionId:'shift2-012',revision:12,expiresAt:2000,options});
const item=(id,table,kind='take',patch={})=>({id:kind+'-'+id,kind,guest:id,table,service:'eat-in',patienceMs:12000,prepMs:4000,walkMs:2000,...patch});
test('a real five-table room exports only reachable jobs and no customer names',()=>{
 const room=shiftRoom(1);room.rankUntil=100;
 step(room,11);
 room.tables.slice(0,4).forEach(t=>t.phase='seated');
 const p=dispatchSnapshot(room,{waiter:'waiter',decisionId:'a12',revision:4,expiresAt:2000});
 assert.ok(p.options.some(o=>o.kind==='seat'&&o.table==='E'));
 assert.ok(p.options.some(o=>o.service==='takeaway'&&o.table===null));
 assert.doesNotMatch(JSON.stringify(p),/Nora|Remy/);
 assert.deepEqual(validateDispatch(p).options,p.options);
 room.people.waiter.job={task:'take'};
 assert.equal(dispatchSnapshot(room,{waiter:'waiter',decisionId:'a12',revision:4,expiresAt:2000}).options.length,0);
});
test('a called pickup wins without an AI call and other work ranks by spare time',async()=>{
 const d=item(0,'D'),e=item(1,'E','take',{patienceMs:9500,walkMs:1100});
 const selected=await rankDispatch(payload([d,e]),{now:()=>1000,useModel:false});
 assert.deepEqual(selected,{decisionId:'shift2-012',revision:12,waiter:'waiter',status:'chosen',job:'take-1',decisionBy:'rules'});
 const pickup=await rankDispatch(payload([d,e,item(2,'E','collect')]),{now:()=>1000,useModel:true,key:'mock',select:()=>assert.fail('Do not call the model for pickups')});
 assert.equal(pickup.job,'collect-2');
});
test('late choices report expiry and invalid or duplicate options cannot get selected',async()=>{
 const p=payload([item(0,'D'),item(1,'E')]);let now=1800;
 const late=await rankDispatch(p,{now:()=>now,useModel:true,key:'mock',select:async data=>{now=2001;return{job:data.options[0].id};}});
 assert.equal(late.status,'expired');assert.equal(late.job,null);
 const noJobs=await rankDispatch(payload([]),{now:()=>1000,useModel:false});assert.equal(noJobs.status,'no-work');
 assert.throws(()=>validateDispatch(payload([item(0,'F')])),/table/);
 assert.throws(()=>validateDispatch(payload([item(0,'E'),item(0,'E')])),/option/);
 await assert.rejects(rankDispatch(p,{now:()=>1000,useModel:true,key:'mock',select:async()=>({job:'bogus'})}),/unavailable/);
});
