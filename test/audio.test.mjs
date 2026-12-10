import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cafeSound,serviceCues} from '../public/cafe-sound.mjs';
test('the game makes no audio requests until enabled and pauses immediately when muted',()=>{
 const made=[];
 const s=cafeSound(path=>{const a={path,paused:true,play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true}};made.push(a);return a;});
 s.setPlaying(true);s.cue('arrival');assert.equal(made.length,0);
 s.setEnabled(true);assert.equal(made[0].loop,true);assert.equal(made[0].paused,false);
 s.cue('arrival');assert.equal(made[1].paused,false);
 s.setVisible(false);assert.ok(made.every(x=>x.paused));
 s.setVisible(true);assert.equal(made[0].paused,false);
 s.setEnabled(false);assert.ok(made.every(x=>x.paused));
});
test('audio cues follow new guests, preparation, completed tickets and takings',()=>{
 const first={next:0,pour:false,ready:0,earned:0};const next={next:1,pour:true,ready:1,earned:4};
 assert.deepEqual(serviceCues(first,next),['arrival','pour','ready','paid']);
 assert.deepEqual(serviceCues(next,next),[]);
});
test('a restored setting waits for a gesture but enabling sound plays before the first shift',()=>{
 const made=[];
 const s=cafeSound(path=>{const a={path,paused:true,play(){this.paused=false;return Promise.resolve()},pause(){this.paused=true}};made.push(a);return a;});
 s.setEnabled(true);assert.equal(made.length,0);
 s.setEnabled(true,true);assert.equal(made.length,1);
 assert.equal(made[0].paused,false);assert.ok(made[0].volume>.5);
 s.setPlaying(false);assert.equal(made[0].paused,false);
 s.setEnabled(false,true);assert.equal(made[0].paused,true);
});
