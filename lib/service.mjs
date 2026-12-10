import {timingSafeEqual} from 'node:crypto';
import {makeTicket,pick} from './ticket.mjs';
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store','x-content-type-options':'nosniff'}});
function eq(a,b){if(!a||!b)return false;const x=Buffer.from(a),y=Buffer.from(b);return x.length===y.length&&timingSafeEqual(x,y);}
function configured(env){return Boolean(env.CAFE_DEMO_CODE&&(env.TRIGGER_SECRET_KEY||env.OPENAI_API_KEY))}
export function status(env=process.env){return json({configured:configured(env),provider:configured(env)?(env.TRIGGER_SECRET_KEY?'trigger.dev':'openai'):null});}
export async function amend(req,{env=process.env,provider=fetch,wait=(ms)=>new Promise(r=>setTimeout(r,ms))}={}){
 if(!configured(env))return json({error:'The live ticket printer is not configured.'},503);
 if(!eq(req.headers.get('x-demo-code'),env.CAFE_DEMO_CODE))return json({error:'The presenter code did not unlock the printer.'},403);
 try{
  if(!env.TRIGGER_SECRET_KEY){return json({...await makeTicket(pick(),{key:env.OPENAI_API_KEY,model:env.OPENAI_MODEL,provider}),source:'openai'});}
  const headers={authorization:'Bearer '+env.TRIGGER_SECRET_KEY,'content-type':'application/json'},base='https://api.trigger.dev';
  const start=await provider(base+'/api/v1/tasks/cafe-amendment/trigger',{method:'POST',headers,body:'{"payload":{}}',signal:AbortSignal.timeout(6000)});
  if(!start.ok)throw Error('Printer job did not start.');
  const run=(await start.json()).id;
  if(!/^run_[a-z0-9]+$/i.test(run||''))throw Error('Invalid run.');
  for(let t=0;t<21;t++){
   const resp=await provider(base+'/api/v3/runs/'+run,{headers,signal:AbortSignal.timeout(5000)});
   if(!resp.ok)throw Error('Printer job could not be read.');
   const job=await resp.json();
   if(job.status==='COMPLETED'){
    const v=job.output;
    if(!['dairy','oat'].includes(v?.milk)||typeof v.iced!=='boolean'||typeof v.speech!=='string'||!v.speech||v.speech.length>180)throw Error('Invalid receipt.');
    return json(v);
   }
   if(['FAILED','CANCELED','CRASHED','TIMED_OUT','SYSTEM_FAILURE','EXPIRED'].includes(job.status))throw Error('Printer job failed.');
   await wait(800);
  }
  throw Error('Printer job timed out.');
 }catch{return json({error:'The live ticket was unavailable.'},502);}
}
