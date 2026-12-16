import type {DicomSeries} from './dicom';
import type {DicomSegment} from './dicom-seg';
export const splArchive='https://www.openanatomy.org/atlases/nac/abdomen-2016-09.zip';
export const splSource='https://www.openanatomy.org/atlas-pages/atlas-spl-abdomen.html';
export const splLicense='https://www.openanatomy.org/atlas-pages/slicer-license.html';
export const splSize=34861066;
type Label={id:number;label:string;count:number};
export type SplExam={series:DicomSeries;labels:Label[];voxels:Int16Array};
export function splSegment(exam:SplExam,id:number):DicomSegment|undefined{
  const label=exam.labels.find(item=>item.id===id);
  if(!label)return;
  const {rows,columns,slices}=exam.series;const size=rows*columns;
  const mask=new Map<number,Uint8Array>();
  for(let z=0;z<slices.length;z++){
    let output:Uint8Array|undefined;
    const start=z*size;
    for(let i=0;i<size;i++)if(exam.voxels[start+i]===id){output??=new Uint8Array(size);output[i]=1;}
    if(output)mask.set(z,output);
  }
  return {id,label:label.label,mask};
}
