const files={
 music:['coffee-house.mp3',.67],
 arrival:['counter-bell.mp3',.23],
 ready:['counter-bell.mp3',.40],
 pour:['coffee-flow.mp3',.35],
 paid:['till-coins.mp3',.40]
};

export function cafeSound(makeAudio=path=>new Audio(path),onBlocked=()=>{}){
 let enabled=false,activated=false,visible=true,music=null;
 const effects=new Map();
 const make=name=>{
  const [file,volume]=files[name];
  const el=makeAudio('./audio/'+file);el.loop=name==='music';el.volume=volume;return el;
 };
 function sync(){
  if(enabled&&activated&&visible){
   music??=make('music');if(music.paused)music.play().catch(error=>{if(enabled&&visible&&error?.name!=='AbortError')onBlocked(error);});
  }else music?.pause();
  if(!enabled||!visible)for(const fx of effects.values())fx.pause();
 }
 return {
  setEnabled(value,gesture=false){enabled=value;if(gesture)activated=true;sync();},
  setPlaying(value){if(value)activated=true;sync();if(!value)effects.get('pour')?.pause();},
  setVisible(value){visible=value;sync();},
  cue(name){
   if(!enabled||!visible||!(name in files)||name==='music')return;
   const fx=effects.get(name)??make(name);effects.set(name,fx);
   fx.currentTime=0;fx.play().catch(()=>{});
  }
 };
}
export function serviceCues(previous,current){
 const cues=[];
 if(current.next>previous.next)cues.push('arrival');
 if(current.pour&&!previous.pour)cues.push('pour');
 if(current.ready>previous.ready)cues.push('ready');
 if(current.earned>previous.earned)cues.push('paid');
 return cues;
}
export function audioState(room){
 return {next:room.next,earned:room.earned,
  ready:room.guests.filter(g=>g.state==='ready'||g.state==='delivery'||g.state==='paid').length,
  pour:room.playerJob?.type==='prep'&&room.playerJob.finish!=null&&room.playerJob.spot[0]===2
 };
}
