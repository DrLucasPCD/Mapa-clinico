import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {unifiedFilter,keyForAtlasScope,pendingUnifiedFiles} from '../app/atlas-unified.ts';
const manifest=name=>JSON.parse(readFileSync('public/models/detailed/'+name+'.json','utf8')).organs.map(entry=>({sourceId:entry.organ_id,system:entry.system,sourceFile:entry.mesh_file}));
test('visibility combines exact source names and canonical side IDs without leaking the other side',()=>{
  const filter=unifiedFilter({systems:['urinary'],structures:['fibrous-capsule-of-kidney-left']});
  assert.equal(filter({system:'renal',sourceId:'fibrous_capsule_of_kidney_l'}),true);
  assert.equal(filter({system:'renal',sourceId:'fibrous_capsule_of_kidney_r'}),false);
  assert.equal(filter({system:'renal',sourceId:'fake_fibrous_capsule_of_kidney_l'}),false);
  assert.equal(filter({system:'digestive',sourceId:'fibrous_capsule_of_kidney_l'}),false);
  assert.equal(unifiedFilter({structures:[]})({system:'skeletal',sourceId:'femur_l'}),false);
});
test('pending atlas systems are source-specific and only request the data needed once',()=>{
  const female=manifest('manifest_female'),male=manifest('manifest');
  const selected={structures:['ascending_colon','fibrous_capsule_of_kidney_l','kidney_r']};
  assert.deepEqual(pendingUnifiedFiles(female,selected,new Set(),new Set()),['digestive_female.glb','renal_female.glb']);
  assert.deepEqual(pendingUnifiedFiles(female,selected,new Set(['renal_female.glb']),new Set()),['digestive_female.glb']);
  assert.deepEqual(pendingUnifiedFiles(female,{structures:['kidney_r']},new Set(),new Set()),[]);
  assert.deepEqual(pendingUnifiedFiles(male,{structures:['kidney_r']},new Set(),new Set()),['renal_male.glb']);
  assert.deepEqual(pendingUnifiedFiles(male,{systems:['skeletal','digestive']},new Set(),new Set()),['skeletal_male.glb','digestive_male.glb','visceral_male.glb']);
  assert.deepEqual(pendingUnifiedFiles(male,{systems:['skeletal','digestive']},new Set(['skeletal_male.glb','visceral_male.glb']),new Set(['digestive_male.glb'])),[]);
  assert.equal(pendingUnifiedFiles(male,{systems:['digestive','endocrine','respiratory']},new Set(),new Set()).filter(f=>f==='visceral_male.glb').length,1);
});
test('stable anatomical scope ignores selection array identity but distinguishes no structures',()=>{
  assert.equal(keyForAtlasScope(['b','a','b']),keyForAtlasScope(['a','b']));
  assert.notEqual(keyForAtlasScope([]),keyForAtlasScope(undefined));
});
