import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {regionStudios} from '../app/regional-studio.ts';
const male=JSON.parse(readFileSync('public/models/detailed/manifest.json')).organs;
const byId=new Map(male.map(organ=>[organ.organ_id,organ.mesh_file]));
for(const [id,region] of Object.entries(regionStudios))test('regional studio loads only identified model pieces: '+id,()=>{
 for(const layer of region.layers){
   assert.equal(layer.female.length,0);
   assert.equal(new Set(layer.male).size,layer.male.length);
   for(const mesh of layer.male)assert.ok(byId.get(mesh)?.endsWith('_male.glb'),mesh);
   assert.ok(new Set(layer.male.map(mesh=>byId.get(mesh))).size<=4);
 }
});
