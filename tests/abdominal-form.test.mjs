import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import ts from 'typescript';
import * as T from 'three';
const dependencies=['abdomen','hand-model','heart-model','anatomy-surface','flow-cell','disease-model'];
async function url(name){
  let source=await readFile('app/'+name+'.ts','utf8');
  source=source.replaceAll(/from ['"]three['"]/g,"from '"+import.meta.resolve('three')+"'");
  for(const dependency of dependencies)if(source.includes('./'+dependency+"'"))
    source=source.replace('./'+dependency,await url(dependency));
  const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText;
  return 'data:text/javascript;base64,'+Buffer.from(js).toString('base64');
}
const {abdominalContour,abdominalLayerPoint,abdominalMuscle,foregut}=await import(await url('abdomen'));
const {clinicalBody}=await import(await url('clinical-body'));
const {wall}=await import(await url('dissection'));
const bounds=g=>{g.computeBoundingBox();return g.boundingBox;};
test('cutânea arredondada com umbigo; três superfícies recortáveis sem vasos expostos',()=>{
  for(const [u,v] of [[.5,.49],[.8,.25],[.15,.6]]){
    const [skin,fat,fascia]=[0,1,2].map(layer=>abdominalLayerPoint(u,v,layer));
    assert.ok(skin[2]>fat[2]&&fat[2]>fascia[2]);
    assert.ok(skin[2]-fat[2]>1);
  }
  const atNavel=abdominalLayerPoint(.5,170/340-7/340,0);
  assert.ok(abdominalContour(...atNavel.slice(0,2))-atNavel[2]>4);
  const layers=wall('abdomen');
  assert.deepEqual(layers.slice(0,3).map(x=>x.userData.sourceId),['wall_0','wall_1','wall_2']);
  for(const m of layers.slice(0,3))assert.ok(m.geometry.index.count>10_000);
  for (const vessel of layers.slice(3)){
    const p=vessel.geometry.attributes.position;
    for(let i=0;i<p.count;i++)
      assert.ok(p.getZ(i)*1000<abdominalContour(p.getX(i)*1000,p.getY(i)*1000)-5);
  }
});
test('SPL comparative anatomy: bilateral oblique sheets, liver on right (negative X); spleen posterior and left of stomach',()=>{
  // Independent comparison data source: https://www.openanatomy.org/atlas-pages/atlas-spl-abdomen.html
  // LPS label centroids from original ZIP were used to validate relative sides
  // and depth; no measured coordinates or mesh are copied into the authored model.
  const right=bounds(abdominalMuscle('oblique',-1)),left=bounds(abdominalMuscle('oblique',1));
  assert.ok(right.max.x<-40&&left.min.x>40);
  const span=left.getSize(new T.Vector3());
  assert.ok(span.x>75&&span.y>235&&span.z<span.x*.60);
  const body=clinicalBody(false);
  const by=id=>body.children.find(x=>x.userData.sourceId===id);
  const c=id=>bounds(by(id).geometry).getCenter(new T.Vector3());
  assert.ok(c('liver').x<0);
  assert.ok(c('stomach').x<c('spleen').x&&c('stomach').z>c('pancreas').z&&c('stomach').z>c('spleen').z);
  assert.ok(c('kidney_r').x<0&&c('kidney_l').x>0);
  assert.ok(by('rectus_abdominis_0')&&by('rectus_abdominis_0_l'));
  assert.ok(by('rectus_sheath_r')&&by('rectus_sheath_l'));
  const colon=['ascending_colon','transverse_colon','descending_colon','sigmoid_colon'].map(id=>by(id).geometry);
  for(let i=0;i<colon.length-1;i++){
    assert.deepEqual(colon[i].attributes.position.array.slice(-75),colon[i+1].attributes.position.array.slice(0,75));
    assert.deepEqual(colon[i].attributes.normal.array.slice(-75),colon[i+1].attributes.normal.array.slice(0,75));
  }
});
test('authored foregut surfaces have closed ends and nondegenerate cross sections',()=>{
  for(const organ of ['stomach','pancreas']){
    const model=foregut(organ),p=model.attributes.position,idx=model.index;
    assert.equal(idx.count,112*48*6+2*(48-2)*3);
    for(const i of [0,56,112])for(let j=0;j<48;j++){
      const a=new T.Vector3().fromBufferAttribute(p,i*49+j);
      const b=new T.Vector3().fromBufferAttribute(p,i*49+j+1);
      assert.ok(a.distanceTo(b)>.01);
    }
    const edges=new Map();
    const alias=i=>Math.floor(i/49)*48+i%49%48;
    let signedVolume=0;
    for(let i=0;i<idx.count;i+=3){
      const tri=[idx.getX(i),idx.getX(i+1),idx.getX(i+2)];
      const [a,b,c]=tri.map(i=>new T.Vector3().fromBufferAttribute(p,i));
      signedVolume+=a.dot(b.cross(c))/6;
      for(let j=0;j<3;j++){
        const k=alias(tri[j]),l=alias(tri[(j+1)%3]),key=[Math.min(k,l),Math.max(k,l)].join(':');
        const state=edges.get(key)??[0,0];state[0]++;state[1]+=k<l?1:-1;edges.set(key,state);
      }
    }
    assert.ok([...edges.values()].every(([count,winding])=>count===2&&winding===0),organ+' cap or seam winding');
    assert.ok(signedVolume>0,organ+' must face outward');

  }
});
