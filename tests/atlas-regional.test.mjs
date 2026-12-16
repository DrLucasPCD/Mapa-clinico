import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {regionalTracks} from '../app/regional-planes.ts';
import {atlasFolders} from '../app/atlas-guide.ts';
const ids=new Set(JSON.parse(readFileSync('public/models/detailed/manifest.json')).organs.map(o=>o.organ_id));
for(const [folder,tracks] of Object.entries(regionalTracks))test('Regional atlas '+folder,()=>{
 assert.equal(tracks.length,atlasFolders[folder].groups.length);
 for(const t of tracks)for(const p of t.planes){
  assert.equal(new Set(p.structures).size,p.structures.length);
  assert.deepEqual(p.structures.filter(id=>!ids.has(id)),[]);
 }
});
