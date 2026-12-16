import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pelvicTracks,urinaryJourney} from '../app/atlas-pelvis.ts';
const ids=(model)=>new Set(JSON.parse(readFileSync('public/models/detailed/manifest'+(model==='female'?'_female':'')+'.json')).organs.map(o=>o.organ_id));
test('pelvic and urinary layers exclusively reference existing same-variant assets',()=>{
  for(const model of ['male','female']){
    const available=ids(model);
    for(const plane of [...pelvicTracks[model].planes,...urinaryJourney(model)]){
      assert.ok(plane.structures.length>=3);
      assert.ok(plane.structures.every(id=>available.has(id)),plane.title+': '+plane.structures.filter(id=>!available.has(id)));
    }
  }
});
test('pelvic overviews omit absent male rectum and female whole organs, with anatomy explained',()=>{
  const {female,male}=pelvicTracks;
  assert.ok(['rectum','sigmoid_colon','body_of_uterus','fundus_of_bladder_dome'].every(id=>female.planes[0].structures.includes(id)));
  assert.ok(['urinary_bladder','prostate','urethra'].every(id=>male.planes[0].structures.includes(id)));
  assert.match(male.planes[0].missing,/reto masculino não está/);
  for(const plane of urinaryJourney('female'))assert.match(plane.missing,/não um rim inteiro/);
});
test('the route does not cross ureter or kidney sides',()=>{
  for(const model of ['male','female']){
    for(const [i,s] of ['r','l'].entries()){
      const {structures}=urinaryJourney(model)[i];
      assert.ok(structures.includes('ureter_'+s));
      assert.ok(structures.includes((model==='female'?'hilum_of_kidney_':'kidney_')+s));
      assert.ok(!structures.some(id=>id.endsWith(i===0?'_l':'_r')));
    }
  }
});
