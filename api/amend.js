import {amend} from '../lib/service.mjs';
export const config={maxDuration:35};
export function POST(request){return amend(request);}
