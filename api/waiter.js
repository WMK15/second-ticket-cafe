import {waiterRequest} from '../lib/waiter.mjs';
export const config={maxDuration:30};
export function POST(request){return waiterRequest(request);}
