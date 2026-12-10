export function blendPoint(from,to,progress){
 const t=Math.max(0,Math.min(1,progress));
 return from.map((v,i)=>v+(to[i]-v)*t);
}
export function patience(room,guest){
 if(!guest||['paid','gone'].includes(guest.state))return null;
 const window=guest.course?Math.round(room.shift.patience*.7):guest.deadline-guest.arrival;
 const value=Math.max(0,Math.min(1,(guest.deadline-room.elapsed)/Math.max(1,window)));
 return {value,tone:value<=.28?'red':value<=.58?'amber':'green',
  description:value<=.28?'About to leave':value<=.58?'Getting impatient':'Waiting patiently'};
}
