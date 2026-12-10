import {task,wait} from '@trigger.dev/sdk';
import {makeTicket,pick} from '../../../lib/ticket.mjs';
export const cafeAmendment=task({
 id:'cafe-amendment',
 maxDuration:30,
 retry:{maxAttempts:1},
 run:async()=>{
   const recipe=pick();
   const hasModel=Boolean(process.env.OPENAI_API_KEY);
   const receipt=hasModel?await makeTicket(recipe):{milk:recipe.milk,iced:recipe.iced,speech:recipe.example};
   await wait.for({seconds:2});
   return {...receipt,source:hasModel?'openai':'trigger-recipe'};
 }
});
