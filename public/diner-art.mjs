import{WIDTH,HEIGHT,TABLES,ENTRY,BAR,PASTRY,walkable}from './diner-engine.mjs';
const C={tile:['#e0bf80','#dcb775','#e3c384','#dfbe82'],trim:'#4b3228',wood:'#975938',light:'#c58b54'};
export const project=(x,z,y=0)=>[394+(x-z)*39,73+(x+z)*20-y];
const p=project;
const poly=(points,fill,stroke='none',width=1)=>'<polygon points="'+points.map(q=>p(...q).join(',')).join(' ')+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'" />';
const ellipse=(x,y,rx,ry,color,extras='')=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="'+color+'" '+extras+'/>';
function tile(x,z,fill,stroke='#a67f50',attr=''){
 const points=[[x-.5,z-.5],[x+.5,z-.5],[x+.5,z+.5],[x-.5,z+.5]];
 return poly(points,fill,stroke,.65).replace('/>',' '+attr+'/>');
}
function box(x,z,w,d,top,height,side,bottom=0){
 const a=x-w/2,b=x+w/2,f=z-d/2,g=z+d/2;
 return poly([[a,g,bottom],[b,g,bottom],[b,g,height],[a,g,height]],side,'#432d25',.6)+poly([[b,f,bottom],[b,g,bottom],[b,g,height],[b,f,height]],'#705342','#432d25',.6)+poly([[a,f,height],[b,f,height],[b,g,height],[a,g,height]],top,'#432d25',.7);
}
function sign(x,z,y,msg,bg='#273c33',fg='#fff0c7'){
 const [a,b]=p(x,z,y);return '<g><rect x="'+(a-31)+'" y="'+(b-12)+'" width="62" height="22" rx="2" fill="'+bg+'" stroke="#725d43"/><text x="'+a+'" y="'+(b+3)+'" fill="'+fg+'" font-family="system-ui,sans-serif" font-size="11" font-weight="700" text-anchor="middle">'+msg+'</text></g>';
}
function person(x,z,style){
 const [a,b]=p(x,z);
 let s='<g'+(style.role?' data-sprite="'+style.role+'"':'')+(style.guest?' class="seated-guest"':'')+' transform="translate('+a+','+b+')'+(style.scale?' scale('+style.scale+')':'')+'">'+ellipse(0,1,13,5,'#513b3460')+'<path d="M-6-10v11M6-10v11" stroke="#231e19" stroke-width="5" stroke-linecap="round"/><path d="M-11-16q0-12 11-12t11 12l-2 8h-18z" fill="'+style.body+'" stroke="#50392c"/>';
 s+='<circle cx="0" cy="-32" r="8.3" fill="'+(style.skin||'#c98a5e')+'" stroke="#62402c"/><path d="M-8-34a8 8 0 0116 0H-8z" fill="'+(style.hair||'#372b23')+'"/>';
 if(style.apron)s+='<path d="M-6-20h12l2 11H-8z" fill="'+style.apron+'"/>';
 if(style.cup)s+='<path d="M11-18h8l-1 7h-6z" fill="#fff1c6" stroke="#704b2f"/>';
 if(style.label)s+='<rect x="-18" y="-60" width="36" height="15" rx="2" fill="'+style.labelBg+'" stroke="#302c25"/><text x="0" y="-49" fill="#241d16" font-family="system-ui,sans-serif" font-size="8" font-weight="800" text-anchor="middle">'+style.label+'</text>';
 return s+'</g>';
}
function table(t,enhanced=false){
 const {x,z}=t;const seated=t.phase!=='empty';
 let out=box(x+.62,z,.5,.52,'#a8794f',9,'#67422f')+box(x-.61,z,.51,.54,'#a8794f',9,'#67422f');
 if(seated&&!enhanced)out+=person(x-.52,z-.07,{body:t.color,skin:t.id==='C'?'#a66d48':'#d59b69'});
 out+=box(x,z,.12,.12,'#5d3b2e',28,'#59362a');
 out+=box(x,z,.91,.78,'#b9774c',30,'#815138',26);
 const [a,b]=p(x,z,31);
 out+=ellipse(a,b,15,6,'#d89a62')+ellipse(a+10,b-2,4,2,'#f0dfae');
 if(t.phase==='served')out+=ellipse(a-3,b,7,4,'#eee0b9')+'<path d="M'+(a-7)+' '+(b-1)+'h8l-1 6h-6z" fill="#835534"/>';
 if(seated&&enhanced){
  const [gx,gy]=p(x-.51,z+.62);
  const jacket={Nora:'#bd5442',Remy:'#4a698e',Inez:'#6e598d',Mina:'#a45275',Owen:'#327477',Jules:'#ab6c30',Ari:'#846c2e',Robin:'#427a5c'}[t.guest]||t.color;
  out+=person(x-.51,z+.62,{body:jacket,skin:t.id==='C'?'#ad7557':'#e1a576',scale:1.26,guest:true});
  if(t.phase!=='served')out+='<g aria-hidden="true" data-table-patience="'+t.id+'"><rect x="'+(gx-20)+'" y="'+(gy-63)+'" width="40" height="7" rx="2" class="patience-track"/><rect x="'+(gx-18)+'" y="'+(gy-61)+'" width="36" height="3" rx="1" class="patience-fill"/></g>';
 }
 out+=sign(x+.24,z-.35,58,'Table '+t.id,t.phase==='served'?'#486748':'#493529');
 return out;
}
export function draw(svg,room,hov,positions=null){
 let html='<rect width="890" height="525" fill="#26362e"/>';
 html+=poly([[-.55,-.55],[10.56,-.55],[10.56,7.56],[-.55,7.56]],'#61412c','#bc996f',3);
 for(let z=0;z<HEIGHT;z++)for(let x=0;x<WIDTH;x++)html+=tile(x,z,C.tile[(x+z)%4]);
 html+=poly([[-.5,-.5,0],[10.5,-.5,0],[10.5,-.5,48],[-.5,-.5,48]],'#766545','#3a4233',1.2);
 html+=poly([[-.5,-.5,48],[10.5,-.5,48],[10.5,-.5,54],[-.5,-.5,54]],'#ae8c5f');
 html+=poly([[-.51,-.5,0],[-.51,2.5,0],[-.51,2.5,42],[-.51,-.5,42]],'#89774d','#3a4233',1);
 for(let i=1;i<9;i+=2){html+=poly([[i,-.49,10],[i+1.59,-.49,10],[i+1.59,-.49,42],[i,-.49,42]],'#6c8877','#423c2e',2);html+=poly([[i+.75,-.48,10],[i+.84,-.48,10],[i+.84,-.48,42],[i+.75,-.48,42]],'#c9aa72');}
 const door=room.guests?[10,1]:ENTRY;
 html+=tile(door[0],door[1],'#806b43')+tile(BAR[0],BAR[1],'#aa895c')+tile(PASTRY[0],PASTRY[1],'#bb9060');
 if(room.guests)html+=tile(10,3,'#90816a');
 if(hov)html+=tile(hov[0],hov[1],'#f9e7bd','#606e45');
 const sprites=[];
 for(const t of room.tables)sprites.push([t.x+t.z,table(t,!!room.guests)]);
 const waiting=room.guests?room.guests.some(g=>g.state==='waiting'&&!g.takeaway):room.shift?room.queue.length>0:room.tables.some(t=>t.phase==='empty');
 if(room.guests){
  const line=room.guests.filter(g=>g.state==='waiting'||g.state==='seating');
  line.filter(g=>!g.takeaway).slice(0,3).forEach((g,i)=>sprites.push([11+i*.45,person(10.25+i*.18,.86+i*.45,{body:['#7c5141','#945e72','#49705c'][i],hair:'#332420',skin:'#c68252'})]));
  line.filter(g=>g.takeaway).slice(0,3).forEach((g,i)=>sprites.push([13+i*.45,person(10.24+i*.12,3.28+i*.4,{body:['#6b568a','#a97a4d','#4c727c'][i],hair:'#31282a',skin:'#ba8a65'})]));
 }else if(waiting&&!room.people.you.greeting)sprites.push([7,person(.65,6.37,{body:'#7c5141',hair:'#332420',skin:'#c68252'})]);
 sprites.push([5,box(.05,1.63,.9,.8,'#697451',29,'#405039')], [9,box(8,1,1.7,.65,'#546357',23,'#37463a')]);
 let counter=box(3.4,7,4.45,.95,'#bb7b4b',38,'#8e5538')+box(2.5,7,.72,.62,'#596d5c',62,'#2c483c',38)+box(3.7,7,.8,.43,'#e1bd7a',44,'#776443',37);
 counter+=sign(3.12,6.95,69,'Coffee','#415944');
 counter+=box(5,7,.65,.65,'#e7ad77',51,'#a9704a',39)+sign(5,7,72,'Pastries','#765038');
 if(room.guests){
  const machine=box(2.25,6.39,.95,.68,'#526c5c',62,'#365343',34)+box(2.25,6.13,.59,.14,'#d4b49a',46,'#4a3326',37);
  const oven=box(4.93,6.4,.97,.7,'#bc8d68',55,'#62462e',33)+box(4.93,6.06,.69,.12,'#412f23',45,'#7e4d2f',36);
  counter=box(3.55,6.45,4.65,.83,'#bd8557',34,'#875034')+machine+oven;
  // The long counter is a foreground occluder, not a single tile at its midpoint.
  // Public-side staff pass behind the whole fixture; the private barista lane is in front.
  sprites.push([18,'<g data-sprite="counter">'+counter+'</g>']);
 }else sprites.push([10.4,counter]);
 for(const [role,state]of Object.entries(room.people)){
  const [x,z]=state.point; const is=role==='you';
  const depth=room.guests&&(is||z>=7)?19+x*.01:x+z+.45;
  sprites.push([depth,person(...(positions?.[role]??[x,z]),{role,body:is?'#deb267':role==='waiter2'?'#5b9db7':'#5e9b7b',apron:is?'#563627':'#30564a',hair:is?'#3a2a22':'#281d1a',skin:is?'#c58a63':'#a97658',label:is?'YOU':(state.name||'PAT').toUpperCase(),labelBg:is?'#edc984':role==='waiter2'?'#9cd1e0':'#9bd4b2',cup:!!state.drink})]);
 }
 html+=sprites.sort((a,b)=>a[0]-b[0]).map(x=>x[1]).join('');
 html+=room.guests?sign(10.1,1,62,'Entrance','#524832'):sign(1,6,51,'Door','#655237');
 if(room.guests)html+=sign(10.1,3.31,54,'Takeaway','#4c5167')+sign(4.35,7,53,'Pickup','#70543c');
 for(let z=0;z<HEIGHT;z++)for(let x=0;x<WIDTH;x++)if(room.guests?z===7&&x>=2&&x<=5:walkable(x,z))html+=tile(x,z,'transparent','none','class="floor-cell" data-x="'+x+'" data-z="'+z+'"');
 if(room.guests)for(const [id,x,label] of [['coffee',2.25,'Espresso'],['pastry',4.93,'Pastries']]){
  const [a,b]=p(x,6.38,56);
  const ready=room.playerJob?.type==='prep'&&room.playerJob.spot[0]===(id==='coffee'?2:5);
  html+='<g class="machine-hit" data-station="'+id+'" aria-hidden="true"><title>'+label+'</title>'+sign(x,6.38,80,label,ready?'#704b22':'#34493b')+'<rect x="'+(a-37)+'" y="'+(b-39)+'" width="74" height="61" fill="transparent" stroke="transparent" rx="5"/></g>';
 }
 svg.innerHTML=html;
}
