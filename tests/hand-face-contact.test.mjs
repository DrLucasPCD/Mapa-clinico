import {test} from 'node:test';
import assert from 'node:assert/strict';
import {facialContacts} from '../app/face-contact.ts';
const point=(x,y)=>({x,y,z:0});
function face(){
 const f=Array.from({length:468},()=>point(.5,.5));
 for(const [i,x,y] of [[10,.5,.25],[152,.5,.74],[234,.34,.49],[454,.66,.49],[107,.43,.4],[336,.57,.40]])f[i]=point(x,y);
 return f;
}
function hand(tip,side=1){
 const image=Array.from({length:21},()=>point(.24,.22));image[8]=tip;
 return {image,world:image,side};
}
test('held fingertip at forehead or cheek yields distinct plausible touch',()=>{
 const f=face(),h=hand(point(.46,.34)),read=facialContacts();
 assert.deepEqual(read([h],f,0),[]);
 assert.deepEqual(read([h],f,60),[]);
 assert.deepEqual(read([h],f,165).map(s=>[s.kind,s.digits]),[['forehead',[1]]]);
 h.image[8]=point(.58,.54);
 assert.deepEqual(read([h],f,225),[]);
 assert.deepEqual(read([h],f,380).map(s=>[s.kind,s.faceSide]),[['face',-1]]);
 assert.deepEqual(read([h],undefined,440),[]);
 assert.deepEqual(read([h],f,500),[]);
});
test('a fast crossing, out-of-frame face, or lost hand does not trigger',()=>{
 const f=face(),read=facialContacts();
 assert.deepEqual(read([hand(point(.45,.35))],f,0),[]);
 assert.deepEqual(read([hand(point(.56,.57))],f,90),[]);
 assert.deepEqual(read([hand(point(.9,.3))],f,170),[]);
 assert.deepEqual(read([],f,230),[]);
 f[10]=point(.5,-.01);
 assert.deepEqual(read([hand(point(.46,.35))],f,320),[]);
 assert.deepEqual(read([hand(point(.46,.35))],f,480),[]);
});
