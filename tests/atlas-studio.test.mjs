import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {atlasAbdomenLayers,atlasStudioIntegrated,atlasStudioMuscleShapes,atlasStudioViscera} from '../app/atlas-studio.ts';
for(const [variant,ids] of Object.entries(atlasStudioViscera)){
  test('studio viscera use only curated '+variant+' model source',()=>{
    const organs=JSON.parse(readFileSync(variant==='female'?'public/models/detailed/manifest_female.json':'public/models/detailed/manifest.json','utf8')).organs;
    const pieces=organs.filter(o=>ids.includes(o.organ_id));
    assert.equal(pieces.length,ids.length);
    assert.ok(new Set(pieces.map(o=>o.mesh_file)).size<new Set(organs.map(o=>o.mesh_file)).size);
  });
}

test('integrated reference and abdominal dissection never cross subject archives',()=>{
  for(const [variant,ids] of Object.entries(atlasStudioIntegrated)){
    const organs=JSON.parse(readFileSync(variant==='female'?'public/models/detailed/manifest_female.json':'public/models/detailed/manifest.json','utf8')).organs;
    const byId=new Map(organs.map(o=>[o.organ_id,o]));
    for(const active of [ids,...Object.values(atlasAbdomenLayers).map(l=>l[variant])]){
      assert.equal(active.length,new Set(active).size);
      for(const id of active)assert.ok(byId.has(id),variant+': '+id);
      assert.ok(new Set(active.map(id=>byId.get(id).mesh_file)).size<new Set(organs.map(o=>o.mesh_file)).size);
    }
    if(variant==='female')assert.equal(atlasAbdomenLayers.wall.female.length,0);
  }
  for(const id of ['acromial_part_of_deltoid_muscle','sternocostal_head_of_pectoralis_major_muscle','rectus_femoris_muscle']){
    assert.ok(atlasStudioMuscleShapes.includes(id+'_l'));
    assert.ok(atlasStudioMuscleShapes.includes(id+'_r'));
  }
});

test('shoulder, pectoral, thigh and abdominal meshes keep native position and sidedness',()=>{
 const buffer=readFileSync('public/models/detailed/muscular_male.glb');
 const gltf=JSON.parse(buffer.toString('utf8',20,20+buffer.readUInt32LE(12)));
 const list=JSON.parse(readFileSync('public/models/detailed/manifest.json','utf8')).organs;
 const region=(id)=>{
   const name=list.find(o=>o.organ_id===id)?.node;
   const node=gltf.nodes.find(n=>n.name===name);
   const {min,max}=gltf.accessors[gltf.meshes[node.mesh].primitives[0].attributes.POSITION];
   return {x:node.translation[0],y:node.translation[1],length:max[1]-min[1],thickness:max[2]-min[2]};
 };
 for(const id of ['acromial_part_of_deltoid_muscle','clavicular_head_of_pectoralis_major_muscle','rectus_femoris_muscle','rectus_abdominis_muscle']){
   const left=region(id+'_l'), right=region(id+'_r');
   assert.ok(left.x>0 && right.x<0,id);
   assert.ok(Math.abs(left.y-right.y)<0.002,id);
 }
 for(const id of ['acromial_part_of_deltoid_muscle','rectus_femoris_muscle']){
   const {length,thickness}=region(id+'_l');
   assert.ok(length>2*thickness,id+' has an elongated belly instead of an equal-radius ball');
 }
});
