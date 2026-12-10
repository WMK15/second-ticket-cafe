export const variants=[
 {milk:'oat',iced:true,words:'oat milk and served over ice',example:'Actually, could I get that over ice with oat milk?'},
 {milk:'oat',iced:false,words:'oat milk, keep it hot',example:'Sorry, could I get oat milk? Hot is still good.'},
 {milk:'dairy',iced:true,words:'keep dairy milk and serve it over ice',example:'Actually, over ice please. Regular milk is fine.'}
];
export function cleanTicket(v,speech){
  const txt=String(speech||'').trim();
  if(!txt||txt.length>180)throw Error('Invalid customer line.');
  const checks=[v.milk==='oat'?/\boat\b/i:/\bdairy\b|\bregular milk\b/i,v.iced?/\bice[d]?\b/i:/\bhot\b/i];
  if(!checks.every(regex=>regex.test(txt)))throw Error('Customer line did not mention both constraints.');
  return {milk:v.milk,iced:v.iced,speech:txt};
}
export function pick(i=Math.random()){return variants[Math.min(variants.length-1,Math.floor(Math.max(0,i)*variants.length))]}
export async function makeTicket(v,{key=process.env.OPENAI_API_KEY,model=process.env.OPENAI_MODEL||'gpt-4.1-mini',provider=fetch}={}){
 if(!key)throw Error('OpenAI is not configured.');
 const response=await provider('https://api.openai.com/v1/responses',{method:'POST',headers:{'Authorization':'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({
  model,max_output_tokens:180,store:false,
  input:'Write one brief natural sentence from a café customer changing a hot dairy latte to '+v.words+'. Include the exact milk and temperature constraints in the sentence. No extra ingredients, no explanation. Example of meaning: '+v.example,
  text:{format:{type:'json_schema',name:'customer_revision',strict:true,schema:{type:'object',properties:{speech:{type:'string'}},required:['speech'],additionalProperties:false}}}
 }),signal:AbortSignal.timeout(13000)});
 if(!response.ok)throw Error('Vision service returned an error.');
 const reply=await response.json();
 const line=reply?.output?.flatMap(x=>x.content??[]).find(x=>x.type==='output_text')?.text;
 return cleanTicket(v,JSON.parse(line||'{}').speech);
}
