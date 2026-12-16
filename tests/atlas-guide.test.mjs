import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {atlasFolders,matchingAtlasGuide,caseAtlasReferences,canonicalAtlasId,ultrasoundAtlasReference} from '../app/atlas-guide.ts';
const entries=(name)=>JSON.parse(readFileSync('public/models/detailed/'+name+'.json','utf8')).organs.map(x=>({sourceId:x.organ_id,system:x.system,file:x.mesh_file}));
const male=entries('manifest');
const female=entries('manifest_female');
test('each male region has real structures in every advertised layer, without duplicates',()=>{
  for(const region of Object.values(atlasFolders)) for(const group of region.groups){
    const matches=matchingAtlasGuide(male,group);
    assert.ok(matches.length,group.label);
    assert.equal(matches.length,new Set(matches.map(x=>x.sourceId)).size);
  }
  assert.equal(matchingAtlasGuide(female,atlasFolders.encefalo.groups[0]).length,0);
  assert.ok(matchingAtlasGuide(female,atlasFolders.pelve.groups[0]).some(x=>x.sourceId==='body_of_uterus'));
});
test('clinical image links use actual side-specific meshes and never supply fake coordinates',()=>{
  assert.ok(caseAtlasReferences['2604'].every(x=>x.sourceId.endsWith('_r')));
  assert.ok(caseAtlasReferences['87566'].every(x=>x.sourceId.endsWith('_l')));
  for(const targets of Object.values(caseAtlasReferences))for(const x of targets){
    assert.ok(male.some(m=>m.sourceId===x.sourceId),x.sourceId);
    assert.deepEqual(Object.keys(x).sort(),['description','label','sourceId']);
  }
  assert.equal(canonicalAtlasId('fifth_metacarpal_bone_r'),'fifth-metacarpal-bone-right');
});

test('abdominal navigation exposes actual complementary assets without mixing datasets',()=>{
  const groups=atlasFolders.abdome.groups;
  const contains=(manifest,index,id)=>matchingAtlasGuide(manifest,groups[index]).some(x=>x.sourceId===id);
  assert.equal(groups.length,10);
  assert.ok(contains(female,1,'cystic_duct'));
  assert.ok(contains(female,2,'right_branch_of_hepatic_portal_vein'));
  assert.ok(contains(female,5,'horizontal_part_of_duodenum'));
  assert.ok(contains(female,6,'falciform_ligament'));
  assert.ok(contains(male,6,'greater_omentum'));
  assert.ok(contains(male,7,'anterior_branch_of_renal_artery_l'));
  assert.ok(contains(male,8,'linea_alba'));
  assert.ok(contains(male,9,'coeliac_nodes'));
  for(const ids of Object.values(ultrasoundAtlasReference))
    for(const id of ids) assert.ok(male.some(e=>e.sourceId===id),id);
  assert.notEqual(ultrasoundAtlasReference['right-kidney'][0],ultrasoundAtlasReference['left-kidney'][0]);
});
test('layered abdominal dissection never mixes model variants and preserves the source mesh order', async()=>{
  const {abdominalTracks,presentAbdominalStructures}=await import('../app/abdominal-planes.ts');
  assert.equal(abdominalTracks.parede.planes.length,6);
  assert.equal(abdominalTracks.biliopancreatico.planes.length,5);
  for(const track of Object.values(abdominalTracks))for(const plane of track.planes){
    assert.ok(presentAbdominalStructures([...male,...female],plane.structures).length>0,plane.title);
    for(const model of [male,female]){
      const present=presentAbdominalStructures(model,plane.structures);
      assert.deepEqual(present.map(e=>e.sourceId),plane.structures.filter(id=>model.some(e=>e.sourceId===id)));
    }
  }
  const first=abdominalTracks.biliopancreatico.planes[0].structures;
  assert.ok(presentAbdominalStructures(female,first).some(e=>e.sourceId==='common_hepatic_duct'));
  assert.ok(!presentAbdominalStructures(male,first).some(e=>e.sourceId==='common_hepatic_duct'));
});

test('abdominal deep planes preserve renal side and source coverage',async()=>{
  const {abdominalTracks}=await import('../app/abdominal-planes.ts');
  for(const track of Object.values(abdominalTracks))for(const plane of track.planes.filter(p=>p.pmid)){
    assert.match(plane.pmid,/^[0-9]+$/);
    for(const id of plane.structures)assert.ok([...male,...female].some(e=>e.sourceId===id),id);
  }
  const [,right,left]=abdominalTracks.renal.planes;
  assert.ok(right.structures.every(id=>/right|_r$/.test(id)));
  assert.ok(left.structures.every(id=>/left|_l$/.test(id)));
});
