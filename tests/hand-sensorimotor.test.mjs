import {test} from 'node:test';
import assert from 'node:assert/strict';
import {motorSignal,visualContacts} from '../app/hand-sensorimotor.ts';
import {preset} from '../app/hand-motion.ts';

const frame=data=>({data});
const move=(base,amount)=>base.map((d,i)=>i===1?{...d,angles:d.angles.map(v=>v+amount)}:d);
const landmarks=()=>{
 const p=(x,y,z=0)=>({x,y,z});
 const w=[p(0,0)];
 for(let i=0;i<5;i++)for(let j=0;j<4;j++)w.push(p(.04-i*.02,-.05-.016*j));
 return w;
};
const obs=(world=landmarks(),side=1,image=world)=>({world,side,image});
const consecutive=(scan,hands,at=0)=>[0,60,120,180].map(t=>scan(hands,t+at));

test('more movement makes a brighter signal, not a held bent pose',()=>{
 const base=preset(.2);
 const slow=motorSignal(1,frame(move(base,4)),frame(base),55);
 const quick=motorSignal(1,frame(move(base,12)),frame(base),55);
 assert.equal(slow.side,1);
 assert.ok(slow.level>0&&quick.level>slow.level);
 assert.ok(quick.digits[1]>0&&quick.digits[0]===0);
 assert.equal(motorSignal(1,frame(base),frame(base),55).level,0);
 assert.equal(motorSignal(-1,frame(move(base,12)),undefined,55).level,0);
 assert.equal(motorSignal(1,frame(base),frame(base),200,quick).level<quick.level,true);
});
test('pinch requires sustained proximity; signal persists through slight jitter and clears on loss',()=>{
 const p=landmarks(),scan=visualContacts();
 p[4]={...p[8],x:p[8].x+.004};
 const [start,,pinch]=consecutive(scan,[obs(p)]);
 assert.deepEqual(start,[]);
 assert.deepEqual(pinch,[{side:1,digits:[0,1],palm:false,kind:'finger'}]);
 p[4]={...p[8],x:p[8].x+.009};
 assert.equal(scan([obs(p)],210).length,1);
 assert.deepEqual(scan([],270),[]);
 assert.deepEqual(scan([obs(p)],330),[]);
});
test('palm touch is independent from fingertip touch, 2D overlap alone is insufficient on same hand',()=>{
 const p=landmarks();
 p[8]={x:0,y:-.04,z:.035};
 assert.deepEqual(consecutive(visualContacts(),[obs(p)]).at(-1),[]);
 p[8]={...p[8],z:.003};
 assert.deepEqual(consecutive(visualContacts(),[obs(p,-1)]).at(-1),[{side:-1,digits:[1],palm:true,kind:'palm'}]);
});
test('two handed touch needs a visible approach; both sides are attributed regardless of order',()=>{
 const a=landmarks(),b=landmarks();
 const ia=a.map(p=>({...p,x:p.x+.4,y:p.y+.4}));
 const ib=b.map(p=>({...p,x:p.x+.6,y:p.y+.4}));
 const hands=[obs(a,1,ia),obs(b,-1,ib)],scan=visualContacts();
 assert.deepEqual(scan(hands,0),[]);
 ib[8]={...ia[4],x:ia[4].x+.002};
 assert.deepEqual(consecutive(visualContacts(),hands).at(-1),[]);
 const results=consecutive(scan,[...hands].reverse(),60).at(-1);
 assert.deepEqual(results,[{side:1,digits:[0],palm:false,kind:'finger'},{side:-1,digits:[1],palm:false,kind:'finger'}]);
 assert.deepEqual(scan([],300),[]);
});
