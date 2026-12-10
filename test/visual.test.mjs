import {test} from 'node:test';
import assert from 'node:assert/strict';
import {blendPoint,patience} from '../public/diner-visual.mjs';
import {draw} from '../public/diner-art.mjs';
import {shiftRoom,step} from '../public/diner-service.mjs';
test('visual movement interpolates to the next tile without changing gameplay coordinates',()=>{
 const start=[2,7],end=[3,7];
 assert.deepEqual(blendPoint(start,end,.5),[2.5,7]);
 assert.deepEqual(blendPoint(start,end,2),end);
 assert.deepEqual(start,[2,7]);
});
test('patience drains and changes green to amber to red; served guests have no bar',()=>{
 const r=shiftRoom(0),g={arrival:0,deadline:60,state:'ticket'};
 assert.equal(patience(r,g).value,1);assert.equal(patience(r,g).tone,'green');
 r.elapsed=32;assert.equal(patience(r,g).tone,'amber');
 r.elapsed=52;assert.equal(patience(r,g).tone,'red');
 r.elapsed=65;assert.equal(patience(r,g).value,0);
 g.state='paid';assert.equal(patience(r,g),null);
});
test('the seated guest and patience bar render on the foreground side of the table',()=>{
 const r=shiftRoom(0);step(r,7);
 const svg={innerHTML:''};draw(svg,r,null);
 assert.match(svg.innerHTML,/class="seated-guest".*scale\(1\.26\)/);
 assert.match(svg.innerHTML,/data-table-patience="A"/);
});
