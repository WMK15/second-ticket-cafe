export const MENU = {
 espresso: {name:'Espresso', station:'coffee', price:4, ms:2400},
 latte: {name:'Oat latte', station:'coffee', price:6, ms:4000},
 iced: {name:'Iced coffee', station:'coffee', price:5, ms:3200},
 croissant: {name:'Croissant', station:'pastry', price:4, ms:2700},
 bun: {name:'Cinnamon bun', station:'pastry', price:5, ms:3100}
};
export const SHIFTS = [
 {name:'First service', seconds:105, patience:65, interval:23, target:13, orders:[['espresso'],['croissant'],['latte']]},
 {name:'The regulars', seconds:120, patience:60, interval:16, target:23, orders:[['latte','croissant'],['iced'],['bun'],['espresso','croissant']]},
 {name:'Coffee break', seconds:130, patience:58, interval:14, target:28, orders:[['espresso','bun'],['latte'],['iced','croissant'],['bun'],['latte','bun']]},
 {name:'Lunch rush', seconds:145, patience:56, interval:13, target:37, orders:[['iced','bun'],['espresso','croissant'],['latte','bun'],['iced'],['espresso','bun'],['latte','croissant']]},
 {name:'Full house', seconds:155, patience:55, interval:12, target:45, orders:[['latte','croissant'],['iced','bun'],['latte','bun'],['espresso','croissant'],['iced','croissant'],['bun'],['latte','croissant']]},
 {name:'Last orders', seconds:165, patience:53, interval:11, target:54, orders:[['latte','bun'],['iced','croissant'],['espresso','bun'],['latte','croissant'],['iced','bun'],['latte','bun'],['espresso','croissant'],['iced','croissant']]}
];
const NAMES=['Nora','Remy','Inez','Mina','Owen','Jules','Ari','Robin'];
export function ticket(shift,i,arrival) {
 return {id:i, name:NAMES[i], arrival, deadline:arrival+shift.patience, items:shift.orders[i].map(id=>({id,phase:'ordered'}))};
}
