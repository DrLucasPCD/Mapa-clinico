import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';

const js=ts.transpileModule(await readFile('app/brain-function.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022}}).outputText;
const {brainRegions,brainScenarios,brainPhase,brainRoleColor}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
const manifest=JSON.parse(await readFile('public/models/detailed/manifest.json','utf8'));
const canonical=id=>id.replace(/_l$/,'_left').replace(/_r$/,'_right').replace(/_/g,'-');
test('functional regions map to existing brain meshes, not fabricated geometry',()=>{
 const organs=new Map(manifest.organs.filter(o=>o.path[0]==='Central nervous system' && o.path[1]==='Brain').map(o=>[canonical(o.organ_id),o]));
 for(const entry of Object.values(brainRegions)) assert(organs.has(entry.mesh),entry.mesh);
 for(const [key,scenario] of Object.entries(brainScenarios)){
  assert(scenario.caveat && scenario.source.url.startsWith('https://') && scenario.phases.length>=3,key);
  for(const phase of scenario.phases){
   assert(phase.sites.every(site=>brainRegions[site.key]),phase.title);
   for(const [from,to] of phase.paths) assert(brainRegions[from] && brainRegions[to] && from!==to,phase.title);
  }
 }
});
test('stroke and delirium do not model patient lesion, seizure spread is distinguishable',()=>{
 const state={scenario:'stroke',phase:1,animate:true,signals:true};
 assert.equal(brainPhase(state).paths.length,0);
 assert.match(brainScenarios.delirium.caveat,/não tem uma lesão única/i);
 assert.notEqual(brainRoleColor('stroke','altered'),brainRoleColor('seizure','altered'));
 assert.equal(brainPhase({...state,phase:-1}),brainScenarios.stroke.phases[0]);
 assert(brainPhase({...state,scenario:'seizure'}).paths.length>0);
});
