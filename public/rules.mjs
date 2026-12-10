export const base={milk:'dairy',iced:false};
export const alt={milk:'oat',iced:true,speech:'Sorry, could you put that over ice and use oat milk instead?'};
export function fresh(){return {shots:0,cup:{shot:false,milk:null,iced:false},discarded:0,served:0};}
export function change(s,action){
 const cup={...s.cup},n={...s,cup};
 if(action==='pull'&&!s.shots)n.shots=1;
 if(action==='shot'&&s.shots&&!cup.shot){n.shots--;cup.shot=true}
 if(['oat','dairy'].includes(action)&&!cup.milk)cup.milk=action;
 if(action==='ice')cup.iced=true;
 if(action==='discard'&&(cup.shot||cup.milk||cup.iced)){n.cup=fresh().cup;n.discarded++}
 return n;
}
export function ready(s,t){return s.cup.shot&&s.cup.milk===t.milk&&s.cup.iced===t.iced}
export function can(s,a){switch(a){case 'pull':return !s.shots&&!s.cup.shot;case 'shot':return !!s.shots&&!s.cup.shot;case 'dairy':case 'oat':return !s.cup.milk;case 'ice':return !s.cup.iced;case 'discard':return !!(s.cup.shot||s.cup.milk||s.cup.iced);default:return false}}
