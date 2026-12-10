import {pickJob} from './waiter.mjs';

const field=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
const text=(s,max)=>typeof s==='string'&&s.length>0&&s.length<=max&&/^[a-zA-Z0-9_-]+$/.test(s);
export function validateDispatch(input){
 const {schemaVersion,decisionId,revision,expiresAt,waiter,options}=input??{};
 if(schemaVersion!==1||!text(decisionId,64)||!field(revision,1000000)||!field(expiresAt,Number.MAX_SAFE_INTEGER)||!['waiter','waiter2'].includes(waiter)||!Array.isArray(options)||options.length>8)throw Error('Invalid dispatch snapshot.');
 const seen=new Set();
 const legal=options.map(option=>{
  const {id,kind,guest,table,service,patienceMs,prepMs,walkMs}=option??{};
  if(!['seat','take','collect'].includes(kind)||!field(guest,7)||id!==kind+'-'+guest||seen.has(id)||!['eat-in','takeaway'].includes(service)||!field(patienceMs,180000)||!field(prepMs,60000)||!field(walkMs,30000))throw Error('Invalid dispatch option.');
  if(service==='eat-in'&&!['A','B','C','D','E'].includes(table)||service==='takeaway'&&(table!==null||kind==='seat'))throw Error('Invalid dispatch table.');
  seen.add(id);return {id,kind,guest,table,service,patienceMs,prepMs,walkMs};
 });
 return {decisionId,revision,expiresAt,waiter,options:legal};
}
const slack=o=>o.patienceMs-o.prepMs-o.walkMs;
export async function rankDispatch(input,{now=Date.now,useModel=process.env.TRIGGER_DINER_USE_MODEL==='true',key=process.env.OPENAI_API_KEY,select=pickJob}={}){
 const data=validateDispatch(input);
 const result={decisionId:data.decisionId,revision:data.revision,waiter:data.waiter};
 if(now()>=data.expiresAt)return {...result,status:'expired',job:null,decisionBy:'rules'};
 if(!data.options.length)return {...result,status:'no-work',job:null,decisionBy:'rules'};
 const sorted=[...data.options].sort((a,b)=>Number(b.kind==='collect')-Number(a.kind==='collect')||slack(a)-slack(b)||a.walkMs-b.walkMs||a.guest-b.guest);
 let chosen=sorted[0],decisionBy='rules';
 if(useModel&&key&&sorted.length>1&&chosen.kind!=='collect'){
  const offered=sorted.map((o,i)=>({id:'order-'+(o.table||'A')+'-'+i,kind:'order',label:[o.kind,o.service,'wait '+o.patienceMs+'ms','prep '+o.prepMs+'ms','walk '+o.walkMs+'ms'].join(', ')}));
  const pick=await select({priority:'orders',options:offered},{key});
  const index=offered.findIndex(o=>o.id===pick.job);
  if(index===-1)throw Error('Model picked an unavailable dispatch job.');
  chosen=sorted[index];decisionBy='openai';
 }
 if(now()>=data.expiresAt)return {...result,status:'expired',job:null,decisionBy};
 return {...result,status:'chosen',job:chosen.id,decisionBy};
}
