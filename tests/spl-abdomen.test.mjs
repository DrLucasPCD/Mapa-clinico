import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {makeSplExam,readSplArchive,readSplNrrd} from '../app/spl-abdomen.ts';
import {splSegment,splSize} from '../app/spl-reference.ts';
import {pixelCenter} from '../app/patient-geometry.ts';
import ts from 'typescript';
const geom=new URL('../app/patient-geometry.ts',import.meta.url).href;
const load=name=>import('data:text/javascript;base64,'+Buffer.from(ts.transpileModule(readFileSync('app/'+name+'.ts','utf8')
  .replace("'./patient-geometry'", JSON.stringify(geom)),
  {compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64'));
const {regularVolumeGrid}=await load('mpr');
const {representativeLesionVoxel}=await load('acquired-planes');
const grid=(pixels)=>({dims:[3,2,2],origin:[-10,11,15],directions:[[.9,0,0],[0,-.9,0],[0,0,-1.5]],pixels:Int16Array.from(pixels)});
const intensities=[-300,40,50,42,-1024,100,125,100,200,250,200,180];
const voxels=[0,0,0,0,0,0,0,3,3,0,10,0];
const table='# synthetic\n3 liver 255 0 0 255\n10 gallbladder 0 255 0 255\n22 unused 255 0 0 255';
test('keeps same-source LPS and label voxel coordinates including negative directions',()=>{
  const exam=makeSplExam(grid(intensities),grid(voxels),table);
  assert.deepEqual(exam.labels.map(x=>x.id),[3,10]);
  assert.equal(regularVolumeGrid(exam.series).stepMm,1.5);
  const selected=splSegment(exam,10);
  assert.equal(selected.mask.get(1)[4],1);
  assert.equal(selected.mask.has(0),false);
  const cursor=representativeLesionVoxel(selected.mask,exam.series);
  assert.deepEqual(cursor,{slice:1,row:1,column:1});
  assert.deepEqual(pixelCenter(exam.series.slices[cursor.slice],cursor.row,cursor.column),[-9.1,10.1,13.5]);
  assert.equal(exam.series.slices[cursor.slice].pixels[4],200);
});
test('refuses mismatched grids even when array sizes match',()=>{
  const mask=grid(voxels);
  assert.throws(()=>makeSplExam(grid(intensities),{...mask,origin:[-10,11,14]},table),/mesma grade/);
  assert.throws(()=>makeSplExam(grid(intensities),{...mask,directions:[[.9,0,0],[0,.9,0],[0,0,-1.5]]},table),/mesma grade/);
  assert.throws(()=>makeSplExam(grid(intensities),mask,'16 unused 0 0 0 255'),/Nenhuma/);
});
test('NRRD validates semantic header and reads signed little-endian data',async()=>{
  const head='NRRD0004\ntype: short\ndimension: 3\nspace: left-posterior-superior\nsizes: 3 2 2\nspace directions: (.9,0,0) (0,-.9,0) (0,0,-1.5)\nendian: little\nencoding: gzip\nspace origin: (-10,11,15)\n\n';
  const raw=Buffer.alloc(intensities.length*2);intensities.forEach((v,i)=>raw.writeInt16LE(v,i*2));
  const nrrd=Uint8Array.from(Buffer.concat([Buffer.from(head),gzipSync(raw)]));
  const decoded=await readSplNrrd(nrrd);
  assert.deepEqual(Array.from(decoded.pixels),intensities);
  await assert.rejects(readSplNrrd(Uint8Array.from(Buffer.concat([Buffer.from(head),gzipSync(raw.subarray(2))]))),/incompleto/);
});
test('rejects a modified or unrelated package before reading ZIP entries',async()=>{
  await assert.rejects(readSplArchive(new ArrayBuffer(80)),/ZIP oficial/);
  await assert.rejects(readSplArchive(new ArrayBuffer(splSize)),/edição oficial/);
});
test('public SPL original integration fixture (explicit local file; never stored in git)',{skip:!process.env.SPL_ABDOMEN_FIXTURE},async()=>{
  const x=await readSplArchive(Uint8Array.from(readFileSync(process.env.SPL_ABDOMEN_FIXTURE)).buffer);
  assert.equal(x.labels.length,94);
  assert.equal(x.series.slices.length,113);
  assert.equal(splSegment(x,3).mask.size>10,true);
  assert.equal(x.labels.find(y=>y.id===10).count,5885);
});
