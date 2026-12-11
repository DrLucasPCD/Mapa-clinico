import assert from 'node:assert/strict';
import test from 'node:test';
import { recordWorkspace } from '../app/workspace-trail.ts';
const stop=(key,state={})=>({key,title:key,state});
test('the shared breadcrumb retains the source context and ignores changes within a view',()=>{
 const roi = stop('case:2604',{id:'2604',selection:'cerebrum'});
 const imaging = stop('imaging',{series:'local'});
 const trail = recordWorkspace([],roi,imaging);
 assert.deepEqual(trail,[roi]);
 assert.equal(recordWorkspace(trail,imaging,stop('imaging',{series:'changed'})),trail);
 assert.equal(recordWorkspace(trail,roi,imaging).length,1);
});
test('the study trail is bounded',()=>{
 let state=[];
 for(let i=0;i<40;i++)state=recordWorkspace(state,stop(String(i)),stop(String(i+1)));
 assert.equal(state.length,12);
 assert.equal(state.at(-1).key,'39');
});
