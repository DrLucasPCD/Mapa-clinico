import type { DicomSlice } from './dicom';
import type { SplExam } from './spl-reference';
import type { Point3 } from './patient-geometry';

const splSize=34861066;
const archiveHash='1cf85dbc820767b7c3095790ff38ae150a085af713061a2f0e950e355e4dc7c8';
const base='abdomen-2016-09/Data/';
const wanted=[base+'I.nrrd',base+'seg.nrrd',base+'AbdominalAtlasColors.ctbl'];
const decode=new TextDecoder();
const sampleBudget=256*256*113;
type Grid={dims:Point3;directions:[Point3,Point3,Point3];origin:Point3;pixels:Int16Array};
const fail=(message:string):never=>{throw Error(message)};
async function inflate(bytes:Uint8Array<ArrayBuffer>, format:'gzip'|'deflate-raw', limit:number) {
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream(format)).getReader();
  const chunks:Uint8Array[]=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;
    if(size>limit){await reader.cancel();fail('O pacote excede o tamanho permitido após descompactar.');}chunks.push(value);}
  const output=new Uint8Array(size);let offset=0;
  for(const chunk of chunks){output.set(chunk,offset);offset+=chunk.length;}return output;
}
async function extractKnownZip(data:Uint8Array<ArrayBuffer>) {
  const view=new DataView(data.buffer);
  let end=data.length-22;
  for(;end>=Math.max(0,data.length-65557);end--)if(view.getUint32(end,true)===0x06054b50&&end+22+view.getUint16(end+20,true)===data.length)break;
  if(end<0)fail('ZIP original inválido.');
  const entries=view.getUint16(end+10,true), central=view.getUint32(end+16,true);
  const output=new Map<string,Uint8Array<ArrayBuffer>>();
  for(let i=0,p=central;i<entries;i++){
    if(p+46>end||view.getUint32(p,true)!==0x02014b50)fail('Índice ZIP inválido.');
    const flags=view.getUint16(p+8,true), method=view.getUint16(p+10,true), compressed=view.getUint32(p+20,true), original=view.getUint32(p+24,true);
    const nameLength=view.getUint16(p+28,true), extraLength=view.getUint16(p+30,true), commentLength=view.getUint16(p+32,true), local=view.getUint32(p+42,true);
    const name=decode.decode(data.subarray(p+46,p+46+nameLength));p+=46+nameLength+extraLength+commentLength;
    if(!wanted.includes(name))continue;
    if(output.has(name)||flags&1||original>16*1024*1024||local+30>central||view.getUint32(local,true)!==0x04034b50)fail('Entrada do ZIP fora do formato esperado.');
    const start=local+30+view.getUint16(local+26,true)+view.getUint16(local+28,true);
    if(start+compressed>central)fail('Entrada ZIP truncada.');
    const bytes=data.slice(start,start+compressed);
    const content=method===0?bytes:method===8?await inflate(bytes,'deflate-raw',original):fail('Método ZIP não aceito.');
    if(content.byteLength!==original)fail('Tamanho de entrada ZIP inválido.');output.set(name,content);
  }
  if(output.size!==wanted.length)fail('TC, rótulos e tabela precisam estar no mesmo pacote.');
  return [output.get(wanted[0])!,output.get(wanted[1])!,output.get(wanted[2])!] as const;
}
const tuple=(source:string|undefined):Point3=>{
  const out=source?.replace(/[()]/g,'').split(',').map(Number);
  if(out?.length!==3||!out.every(Number.isFinite))return fail('Vetor LPS inválido.');
  return out as Point3;
};
export async function readSplNrrd(bytes:Uint8Array<ArrayBuffer>):Promise<Grid>{
  const marker=bytes.findIndex((value,index)=>value===10&&bytes[index+1]===10);
  if(marker<0||marker>4096)fail('Cabeçalho NRRD inválido.');
  const lines=decode.decode(bytes.subarray(0,marker)).split('\n');
  if(lines[0]!=='NRRD0004')fail('Versão NRRD não reconhecida.');
  const values=new Map(lines.slice(1).filter(line=>line&&!line.startsWith('#')).map(line=>{const index=line.indexOf(':');return [line.slice(0,index),line.slice(index+1).trim()];}));
  if(values.get('type')!=='short'||values.get('dimension')!=='3'||values.get('endian')!=='little'||values.get('encoding')!=='gzip'||values.get('space')!=='left-posterior-superior')fail('Tipo ou referenciação NRRD incompatível.');
  const dims=values.get('sizes')?.split(/\s+/).map(Number) as Point3|undefined;
  if(dims?.length!==3||dims.some(value=>!Number.isSafeInteger(value)||value<2)||dims.reduce((a,b)=>a*b,1)>sampleBudget)return fail('Dimensões NRRD fora do limite.');
  const vectors=values.get('space directions')?.match(/\([^)]*\)/g);
  if(vectors?.length!==3)return fail('Direções NRRD incompletas.');
  const directions=vectors.map(tuple) as Grid['directions'];
  const origin=tuple(values.get('space origin'));
  const expected=dims.reduce((a,b)=>a*b,2);
  const buffer=await inflate(bytes.slice(marker+2),'gzip',expected);
  if(buffer.byteLength!==expected)fail('Volume NRRD incompleto.');
  const pixels=new Int16Array(expected/2);
  const data=new DataView(buffer.buffer);for(let i=0;i<pixels.length;i++)pixels[i]=data.getInt16(i*2,true);
  return{dims,directions,origin,pixels};
}
const norm=(v:Point3)=>Math.hypot(...v);
const close=(a:readonly number[],b:readonly number[])=>a.length===b.length&&a.every((n,i)=>Math.abs(n-b[i])<1e-6);
export function makeSplExam(image:Grid,mask:Grid,table:string):SplExam {
  if(!close(image.dims,mask.dims)||!close(image.origin,mask.origin)||image.directions.some((v,i)=>!close(v,mask.directions[i])))fail('TC e rótulos não compartilham a mesma grade e origem LPS.');
  const [columns,rows,depth]=image.dims;
  const [axisX,axisY,axisZ]=image.directions;
  const [sx,sy,sz]=image.directions.map(norm);
  if(!(axisX[0]>0&&axisY[1]<0&&axisZ[2]<0)||[axisX[1],axisX[2],axisY[0],axisY[2],axisZ[0],axisZ[1]].some(v=>Math.abs(v)>1e-8)||![sx,sy,sz].every(v=>v>0))fail('Orientação diferente da grade SPL conhecida.');
  const perSlice=rows*columns,id='spl-abdomen-original-nrrd';
  const slices:DicomSlice[]=Array.from({length:depth},(_,z)=>({
    seriesId:id,modality:'CT',rows,columns,pixels:image.pixels.subarray(z*perSlice,(z+1)*perSlice),
    slope:1,intercept:0,windowCenter:45,windowWidth:350,invert:false,
    position:[image.origin[0],image.origin[1],image.origin[2]+z*axisZ[2]],
    orientation:[1,0,0,0,-1,0],pixelSpacing:[sy,sx],instance:z+1,sourceName:'SPL Abdome · NRRD',
  }));
  const counts=new Map<number,number>();
  for(const voxel of mask.pixels)if(voxel>0)counts.set(voxel,(counts.get(voxel)??0)+1);
  const labels:SplExam['labels']=[];
  for(const line of table.split(/\r?\n/)){
    const match=line.match(/^\s*(\d+)\s+(\S+)\s+\d+\s+\d+\s+\d+\s+\d+\s*$/);if(!match)continue;
    const id=Number(match[1]),count=counts.get(id);if(count&&!labels.some(item=>item.id===id))labels.push({id,label:match[2].replace(/_/g,' '),count});
  }
  if(!labels.length)fail('Nenhuma estrutura nomeada está presente no mapa de rótulos.');
  const pt:Record<number,string>={2:'Ossos',3:'Fígado',4:'Baço',6:'Pâncreas',7:'Aorta',8:'Veia cava inferior',9:'Cólon e íleo',10:'Vesícula biliar',11:'Veia mesentérica inferior',12:'Veia porta e veia mesentérica superior (um rótulo)',13:'Estômago e duodeno (um rótulo)',16:'Tronco celíaco',17:'Artéria esplênica',18:'Artéria gástrica esquerda',19:'Artéria hepática comum',20:'Artéria hepática própria',21:'Artéria gastroduodenal',22:'Artéria mesentérica superior',23:'Artéria mesentérica inferior',24:'Artéria hepática esquerda',25:'Artéria hepática direita',
    29:'Artéria renal esquerda',51:'Rim direito',52:'Rim esquerdo',111:'Suprarrenal direita',112:'Suprarrenal esquerda',126:'Artéria renal direita',
    127:'Artéria epigástrica inferior direita',128:'Veia renal esquerda',129:'Veia renal direita',131:'Psoas direito',135:'Oblíquo externo direito',136:'Oblíquo interno direito',
    141:'Ureter direito',142:'Ureter esquerdo',145:'Pelve renal direita',146:'Pelve renal esquerda',227:'Artéria epigástrica inferior esquerda',
    231:'Psoas esquerdo',235:'Oblíquo externo esquerdo',236:'Oblíquo interno esquerdo'};
  return {series:{id,rows,columns,modality:'CT',slices,plane:'axial'},labels:labels.map(item=>({...item,label:pt[item.id]??item.label})),voxels:mask.pixels};
}
export async function readSplArchive(buffer:ArrayBuffer) {
  if(buffer.byteLength!==splSize)fail('Escolha o ZIP oficial do SPL (34,9 MB), sem extraí-lo ou recomprimi-lo.');
  const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',buffer)),value=>value.toString(16).padStart(2,'0')).join('');
  if(digest!==archiveHash)fail('O arquivo não corresponde à edição oficial conhecida do SPL. Baixe novamente na fonte.');
  const [image,mask,table]=await extractKnownZip(new Uint8Array(buffer));
  const [tc,labels]=await Promise.all([readSplNrrd(image),readSplNrrd(mask)]);
  return makeSplExam(tc,labels,decode.decode(table));
}
