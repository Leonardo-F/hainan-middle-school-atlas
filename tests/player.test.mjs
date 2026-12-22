import test from 'node:test';
import assert from 'node:assert/strict';
import { FUCHENG } from '../js/campus-data.js';
import { playerNavigation, gateSpawn, walkPlayer, PLAYER_RADIUS } from '../js/features/player-navigation.js';

test('both gate spawns are within walkable space and face a clear path',()=>{
  for(const [part,d] of Object.entries(FUCHENG.districts)){
    const nav=playerNavigation(d), spawn=gateSpawn(d,nav,part);
    assert(spawn,part);
    assert(nav.clearPoint(spawn.point,PLAYER_RADIUS));
    const next=walkPlayer(spawn.point,spawn.yaw,1,0,false,.055,nav);
    assert.notDeepEqual(next,spawn.point);
    assert(nav.clearSegment(spawn.point,next,PLAYER_RADIUS));
  }
});
test('walking directions, diagonal speed, run and clamped frame time',()=>{
  const nav={clearSegment:()=>true}, p=[0,0];
  assert.deepEqual(walkPlayer(p,0,1,0,false,.04,nav),[0,-.03]);
  assert.deepEqual(walkPlayer(p,0,0,1,false,.04,nav),[.03,0]);
  const diag=walkPlayer(p,0,1,1,false,.04,nav);assert(Math.abs(Math.hypot(...diag)-.03)<1e-12);
  assert(Math.abs(walkPlayer(p,0,1,0,true,.04,nav)[1])>.03);
  assert.deepEqual(walkPlayer(p,0,1,0,false,10,nav),walkPlayer(p,0,1,0,false,.055,nav));
});
test('blocked building, perimeter, trees and wall sliding',()=>{
  const d={outline:[[0,0],[10,0],[10,10],[0,10]],buildings:[{footprints:[[[4,3],[6,3],[6,7],[4,7]]]}],obstacles:[]};
  const nav=playerNavigation(d,[{point:[2,2],trunk:.4}]);
  assert(!nav.clearPoint([5,5],PLAYER_RADIUS));
  assert(!nav.clearPoint([2,2],PLAYER_RADIUS));assert(!nav.clearPoint([-.2,5],PLAYER_RADIUS));
  let p=[3,5];for(let i=0;i<300;i++)p=walkPlayer(p,0,0,1,true,.055,nav);
  assert(p[0]<4-PLAYER_RADIUS);assert(nav.clearPoint(p,PLAYER_RADIUS));
  const slide=walkPlayer(p,0,1,1,true,.055,nav);assert(slide[1]<p[1]);assert(nav.clearPoint(slide,PLAYER_RADIUS));
  p=[1,1];for(let i=0;i<400;i++)p=walkPlayer(p,0,1,0,true,.055,nav);
  assert(p[1]>=PLAYER_RADIUS);
});
