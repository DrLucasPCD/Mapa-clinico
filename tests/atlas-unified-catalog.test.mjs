import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {pelvicContext,studioInitialLayers,studioVisibleIds} from '../app/atlas-unified-catalog.ts';
for(const variant of ['female','male'])test('one '+variant+' body retains its pelvic/urinary pieces with independent layers',()=>{
 const catalog=JSON.parse(readFileSync('public/models/detailed/manifest'+(variant==='female'?'_female':'')+'.json')).organs.map(o=>({sourceId:o.organ_id,system:o.system==='renal'?'urinary':o.system}));
 const context=pelvicContext(variant), initial=studioVisibleIds(catalog,variant,studioInitialLayers,[]);
 const required=variant==='female'
   ?['rectum','sigmoid_colon','jejunum','body_of_uterus','fundus_of_bladder_dome','renal_cortex_r','renal_cortex_l']
   :['urinary_bladder','prostate','kidney_r','kidney_l','sigmoid_colon','descending_colon'];
 for(const id of required){assert.ok(context.includes(id),id);assert.ok(initial.includes(id),id);}
 assert.ok(!initial.includes(variant==='female'?'prostate':'body_of_uterus'));
 const organs=studioVisibleIds(catalog,variant,['organs'],context);
 for(const id of required)assert.ok(organs.includes(id),id);
 assert.ok(!organs.includes('sacrum'));
 assert.deepEqual(studioVisibleIds(catalog,variant,[],context),[]);
});
