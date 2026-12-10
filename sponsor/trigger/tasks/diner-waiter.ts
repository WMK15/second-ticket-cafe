import {task} from '@trigger.dev/sdk';
import {pickJob} from '../../../lib/waiter.mjs';
export const dinerWaiter=task({
 id:'diner-waiter',maxDuration:25,retry:{maxAttempts:1},
 run:async(payload:unknown)=>pickJob(payload)
});
