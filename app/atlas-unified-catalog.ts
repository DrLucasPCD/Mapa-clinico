import type {DetailedCatalogEntry,DetailedModelVariant} from './detailed-catalog';
import {atlasStudioIntegrated,atlasAbdomenLayers,atlasStudioViscera} from './atlas-studio.ts';
import {pelvicTracks,urinaryJourney} from './atlas-pelvis.ts';

export type UnifiedLayer='skeletal'|'muscular'|'organs';
export const studioLayerNames:Record<UnifiedLayer,string>={skeletal:'Esqueleto',muscular:'Músculos',organs:'Órgãos'};
export const studioInitialLayers:UnifiedLayer[]=['skeletal','organs'];
export const pelvicContext=(variant:DetailedModelVariant)=>
 [...new Set([...pelvicTracks[variant].planes.flatMap(p=>p.structures),...urinaryJourney(variant).flatMap(p=>p.structures)])];
export const abdominalContext=(variant:DetailedModelVariant)=>
 [...new Set(Object.values(atlasAbdomenLayers).flatMap(p=>p[variant]))];
export function studioCatalogLayer(system:string):UnifiedLayer|undefined{
 if(system==='skeletal'||system==='articular')return 'skeletal';
 if(system==='muscular')return 'muscular';
 if(['cardiovascular','digestive','endocrine','lymphatic','nervous','reproductive','respiratory','urinary'].includes(system))return 'organs';
}
export function studioVisibleIds(catalog:DetailedCatalogEntry[],variant:DetailedModelVariant,layers:readonly UnifiedLayer[],extra:readonly string[],all:boolean=false){
 const include=new Set([...atlasStudioIntegrated[variant],...pelvicContext(variant),...atlasStudioViscera[variant],...extra]);
 const active=new Set(layers);
 return catalog.flatMap(entry=>{
  const layer=studioCatalogLayer(entry.system);
  return entry.sourceId&&layer&&active.has(layer)&&(all||entry.system==='skeletal'||include.has(entry.sourceId))?[entry.sourceId]:[];
 });
}
