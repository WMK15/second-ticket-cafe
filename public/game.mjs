import{base,alt,fresh,change,ready,can}from'./rules.mjs';
const by=id=>document.getElementById(id);
const actions=[...document.querySelectorAll('[data-action]')];
let state=fresh(), order=0, target=base, revised=false,pending=false,complete=false,mode='rehearsal',code='',revisionStarted=false,serial=0,reopen=false,liveSource='';
const names=['Hot dairy latte','Hot dairy latte'],descriptions=['One shot, dairy milk, no ice.','One shot, dairy milk, no ice.'];
const feedback=message=>by('feedback').textContent=message;
function render(){
 by('mode').textContent=mode==='live'?(liveSource==='openai'?'Live AI ticket':liveSource==='trigger-recipe'?'Live Trigger.dev ticket':'Live tickets'):'Rehearsal';
 by('unlock').hidden=!reopen||mode==='live';
 by('orderNumber').textContent=complete?'Shift complete':'Order '+(order+1)+' of 2';
 by('orderTitle').textContent=complete?'Counter closed':revised?((target.iced?'Iced':'Hot')+' '+target.milk+' latte'):names[order];
 by('orderText').textContent=complete?'Two customers served.':descriptions[order];
 by('iceShapes').setAttribute('visibility',state.cup.iced?'visible':'hidden');
 by('cupTop').setAttribute('fill',state.cup.milk?'#d2ae76':state.cup.shot?'#855031':'#c1ac89');
 by('espressoDrop').setAttribute('visibility',state.shots?'visible':'hidden');
 by('shotCount').textContent='Espresso shots ready: '+state.shots;
 by('cupSummary').textContent=[state.cup.shot?'espresso':'',state.cup.milk?state.cup.milk+' milk':'',state.cup.iced?'ice':''].filter(Boolean).join(', ')||'Serving cup is empty';
 by('stats').textContent='Served: '+state.served+'/2. Discarded drinks: '+state.discarded+'.';
 by('serve').disabled=complete||pending||order===1&&!revisionStarted;
 actions.forEach(b=>b.disabled=complete||!can(state,b.dataset.action));
}
async function revise(){
 revisionStarted=true;pending=true;const version=serial;
 feedback('The printer is waiting for an update. You can still prepare the drink.');
 render();
 let receipt=alt,fallback=false;
 if(mode==='live'){
  try{
   const r=await fetch('./api/amend',{method:'POST',headers:{'content-type':'application/json','x-demo-code':code},body:'{}',signal:AbortSignal.timeout(24000)});
   const o=await r.json();if(!r.ok||!o.speech)throw Error(o.error||'Ticket failed.');
   receipt=o;liveSource=o.source||'';
  }catch{fallback=true;}
 }else await new Promise(r=>setTimeout(r,1250));
 if(version!==serial)return;
 if(fallback){mode='rehearsal';code=''}
 target=receipt;pending=false;revised=true;
 const revision=by('revision');revision.textContent=(fallback?'Rehearsal ticket: ':'Correction: ')+receipt.speech;revision.hidden=false;
 feedback(fallback?'The live ticket failed. This correction is the rehearsal order.':'The order changed. Use what you’ve already made.');
 render();
}
actions.forEach(button=>button.addEventListener('click',()=>{
 const a=button.dataset.action;if(complete||!can(state,a))return;
 state=change(state,a);
 if(order===1&&!revisionStarted&&a==='pull'){revise();return;}
 if(!pending)feedback(({pull:'Shot ready. Pour it when you’re happy with the cup.',shot:'Espresso poured.',dairy:'Dairy milk added.',oat:'Oat milk added.',ice:'Ice added.',discard:'Cup emptied. Any unpoured shot is still on the counter.'})[a]);
 render();
}));
by('serve').addEventListener('click',()=>{
 if(complete||pending)return;
 if(!ready(state,target)){feedback('Not quite. Check the milk, ice and espresso against the latest ticket.');return;}
 const served=state.served+1;
 state={...fresh(),served,discarded:state.discarded};
 if(order===0){order=1;revised=false;target=base;feedback('Second order. Start with an espresso shot.');}
 else{complete=true;feedback(state.discarded?'Both drinks served. Try another shift without wasting a cup.':'Both drinks served without wasting a cup. Nicely saved.');}
 render();
});
function restart(){serial++;liveSource='';state=fresh();order=0;target=base;revised=pending=complete=revisionStarted=false;by('revision').hidden=true;feedback('Pull an espresso shot to get started.');render();}
by('restart').addEventListener('click',restart);
by('unlockForm').addEventListener('submit',ev=>{ev.preventDefault();code=by('presenter').value;by('presenter').value='';if(code){mode='live';restart();}});
fetch('./api/status',{signal:AbortSignal.timeout(3000)}).then(res=>res.json()).then(r=>{reopen=Boolean(r.configured);render()}).catch(()=>{});
render();
