import test from 'node:test';
import assert from 'node:assert/strict';
import {handAssociation,handMotionObserved,activeHemisphereIds} from '../app/hand-association.ts';
import {preset,readHand} from '../app/hand-motion.ts';
function hand(x,direction=1) {
 const world=[{x:0,y:0,z:0}];
 for(let d=0;d<5;d++)for(let j=0;j<4;j++)world.push({x:(.032-d*.016)*direction,y:-.05-j*.018,z:0});
 return {world,image:world.map(p=>({x:p.x+x,y:p.y+.63,z:p.z})),categoryName:direction===1?'Right':'Left',score:.95};
}
function frame(...observations){
 return {worldLandmarks:observations.map(x=>x.world),landmarks:observations.map(x=>x.image),handedness:observations.map(x=>[{categoryName:x.categoryName,score:x.score}])};
}
test('matches two hands despite detection order and hands on either screen side',()=>{
 const track=handAssociation(p=>!!readHand(p));
 assert.deepEqual(track(frame(hand(.29),hand(.72,-1)),0),[]);
 assert.deepEqual(track(frame(hand(.72,-1),hand(.29)),65),[]);
 const hands=track(frame(hand(.72,-1),hand(.29)),130);
 assert.deepEqual(hands.map(x=>[x.side,x.image[0].x]),[[1,.29],[-1,.72]]);
 const swapped=handAssociation(p=>!!readHand(p));
 for(let i=0;i<2;i++)swapped(frame(hand(.70),hand(.26,-1)),i*65);
 assert.deepEqual(swapped(frame(hand(.70),hand(.26,-1)),130).map(x=>[x.side,x.image[0].x]),[[1,.70],[-1,.26]]);
});
test('rejects duplicate/low confidence, occlusion, swapped labels, then reacquires',()=>{
 const track=handAssociation(p=>!!readHand(p));
 for(let i=0;i<3;i++) track(frame(hand(.25),hand(.75,-1)),65*i);
 assert.deepEqual(track(frame(hand(.75),hand(.25,-1)),195),[]);
 assert.deepEqual(track(frame(hand(.51),hand(.49,-1)),260),[]);
 assert.deepEqual(track(frame({...hand(.25),score:.55},hand(.75,-1)),325).map(x=>x.side),[-1]);
 assert.deepEqual(track(frame(hand(.75,-1)),390).map(x=>x.side),[-1]);
 assert.deepEqual(track(frame({...hand(.25),categoryName:'Left'},hand(.75,-1)),455),[]);
 assert.deepEqual(track(frame(hand(.25),hand(.75,-1)),690).map(x=>x.side),[-1]);
 assert.deepEqual(track(frame(hand(.25),hand(.75,-1)),755).map(x=>x.side),[-1]);
 assert.deepEqual(track(frame(hand(.25),hand(.75,-1)),820).map(x=>x.side),[1,-1]);
});
test('only the moving hand maps to its opposite hemisphere, both if independently moving',()=>{
 const original={data:preset(0),image:hand(.25).image,world:hand(.25).world};
 const same={data:preset(0),image:hand(.25).image,world:hand(.25).world};
 const twitch={...same,image:hand(.255).image};
 const shifted={...same,image:hand(.30).image};
 const flexed={...same,data:preset(.44)};
 assert.equal(handMotionObserved(original),false);
 assert.equal(handMotionObserved(same,original),false);
 assert.equal(handMotionObserved(twitch,original),false);
 assert.equal(handMotionObserved(shifted,original),true);
 assert.equal(handMotionObserved(flexed,original),true);
 assert.deepEqual(activeHemisphereIds([1]),['left']);
 assert.deepEqual(activeHemisphereIds([-1]),['right']);
 assert.deepEqual(activeHemisphereIds([1,-1]),['left','right']);
});
