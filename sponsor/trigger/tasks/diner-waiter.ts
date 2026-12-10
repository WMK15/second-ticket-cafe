import {task} from '@trigger.dev/sdk';
import {pickJob} from '../../../lib/waiter.mjs';
import {rankDispatch} from '../../../lib/dispatch-task.mjs';

export const dinerWaiter=task({
 id:'diner-waiter',maxDuration:20,retry:{maxAttempts:1},
 run:async(payload:unknown)=>{
  // The old presenter endpoint remains compatible with the original task input.
  // Versioned snapshots use the current floor and deadline contract.
  if(payload&&typeof payload==='object'&&'schemaVersion' in payload)return rankDispatch(payload);
  return pickJob(payload);
 }
});
