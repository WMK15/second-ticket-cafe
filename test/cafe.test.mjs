import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,change,ready,base,alt,can} from '../public/rules.mjs';
import {amend,status} from '../lib/service.mjs';
import {pick,makeTicket} from '../lib/ticket.mjs';
const recipe=(s,...actions)=>actions.reduce(change,s);
const req=(code)=>new Request('https://cafe.example/api/amend',{method:'POST',headers:{'x-demo-code':code}});
test('makes the starter order in any valid preparation order',()=>{
 const s=recipe(fresh(),'pull','dairy','shot');assert.equal(ready(s,base),true);assert.equal(ready(s,alt),false);
});
test('the customer amendment can reuse a shot and discard only a mistaken cup',()=>{
 const begun=recipe(fresh(),'pull','dairy');
 const corrected=recipe(begun,'discard','ice','oat','shot');
 assert.equal(ready(corrected,alt),true);assert.equal(corrected.discarded,1);
 assert.equal(ready(recipe(fresh(),'pull','ice','oat','shot'),alt),true);
});
test('does not allow a second shot or milk over milk',()=>{
 const s=recipe(fresh(),'pull','dairy','shot');assert.equal(can(s,'oat'),false);assert.equal(can(s,'pull'),false);
});
test('rejects all anonymous paid calls without a configured presenter code',async()=>{
 assert.equal((await status({OPENAI_API_KEY:'mock'}).json()).configured,false);
 assert.equal((await amend(req('bad'),{env:{OPENAI_API_KEY:'mock',CAFE_DEMO_CODE:'demo'}})).status,403);
});
test('constrains the model line to recipe-compatible changes',async()=>{
 const p=async()=>Response.json({output:[{content:[{type:'output_text',text:JSON.stringify({speech:'Make it iced with oat milk, please.'})}]}]});
 const t=await makeTicket(pick(0),{key:'mock',provider:p});assert.equal(t.milk,'oat');assert.equal(t.iced,true);
 await assert.rejects(makeTicket(pick(.99),{key:'mock',provider:p}));
});
test('Trigger.dev job completion becomes the printed amendment',async()=>{
 let count=0;
 const provider=async url=>{count++;return count===1?Response.json({id:'run_cafe'}):count===2?Response.json({status:'EXECUTING'}):Response.json({status:'COMPLETED',output:alt})};
 const r=await amend(req('demo'),{env:{TRIGGER_SECRET_KEY:'mock',CAFE_DEMO_CODE:'demo'},provider,wait:async()=>{}});
 assert.deepEqual(await r.json(),alt);
});
