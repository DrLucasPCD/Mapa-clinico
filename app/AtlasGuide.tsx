import {useState} from 'react';
import {atlasFolders, matchingAtlasGuide,abdominalTerms,abdominalNotes,abdominalDissection} from './atlas-guide';
import type {Detail} from './dissection';
import type {DetailedCatalogEntry,DetailedModelVariant} from './detailed-catalog';
import {anatomyDisplayName} from './anatomy-details';
import {muscleCard} from './atlas-muscle-guide';
import './atlas-guide.css';
type Props = {
  model:DetailedModelVariant;
  catalog:DetailedCatalogEntry[];
  selected:string;
  onView:(ids:string[],id:string,label:string)=>void;
  onModel:(next:DetailedModelVariant)=>void;
  onCase:(id?:string)=>void;
  onImaging:()=>void;
  onAbdominalDissection:(detail:Detail)=>void;
  onUltrasound:()=>void;
  onLab:(kind:'hand'|'leg'|'heart'|'brain')=>void;
};
const labelFor=(e:DetailedCatalogEntry)=>{
  const muscle=muscleCard(e.sourceId);
  if(muscle)return muscle.name+' · '+(e.id.endsWith('-left')?'esquerdo':e.id.endsWith('-right')?'direito':e.name);
  return abdominalTerms[e.sourceId??'']??anatomyDisplayName(e.id,e.name,e.sourceId);
};
export default function AtlasGuide({model,catalog,selected,onView,onModel,onCase,onImaging,onLab,onAbdominalDissection,onUltrasound}:Props) {
  const [folder,setFolder]=useState('abdome');
  const [group,setGroup]=useState(0);
  const [shown,setShown]=useState(16);
  const [filter,setFilter]=useState('');
  const node=atlasFolders[folder];
  const region=node.groups[group];
  const subset=matchingAtlasGuide(catalog,region);
  const muscle=muscleCard(catalog.find(e=>e.id===selected)?.sourceId);
  const query=filter.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
  const found=subset.filter(entry=>!query||[labelFor(entry),entry.name,entry.latin].filter(Boolean).join(' ')
    .normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().includes(query));
  const lab=folder==='encefalo'?'brain':folder==='coracao'?'heart':folder==='superior'?'hand':folder==='inferior'?'leg':null;
  return <section className="atlas-guide card" aria-labelledby="atlas-guide-title">
    <header><small>ATLAS · ACERVO ANATÔMICO</small><h2 id="atlas-guide-title">Encontre estruturas em 3D</h2>
    <p>Escolha uma região e uma camada. A vista abre as malhas da seleção, sem carregar o corpo inteiro.</p></header>
    <label>Modelo anatômico <select value={model} onChange={e=>onModel(e.target.value==='female'?'female':'male')}>
      <option value="male">Masculino · corpo inteiro</option><option value="female">Feminino · tronco e pelve</option>
    </select></label>
    <label>Região <select value={folder} onChange={e=>{setFolder(e.target.value);setGroup(0);setShown(16);setFilter('')}}>
      {Object.entries(atlasFolders).map(([key,value])=><option key={key} value={key}>{value.label}</option>)}
    </select></label>
    <p>{node.description}</p>
    <div className="atlas-guide-tabs" aria-label="Camadas da região">
      {node.groups.map((g,i)=>{
        const count=matchingAtlasGuide(catalog,g).length;
        return <button key={g.label} aria-pressed={i===group} onClick={()=>{setGroup(i);setShown(16);setFilter('')}}>{g.label} <span>{count}</span></button>;
      })}
    </div>
    {folder==='abdome'&&<p className="atlas-abdominal-note">{abdominalNotes[group]}</p>}
    {subset.length ? <>
      <div className="atlas-guide-actions"><button type="button" onClick={()=>onView(subset.slice(0,region.limit??90).map(e=>e.sourceId!), '', region.label)}>Ver grupo em 3D</button>
      {lab&&<button onClick={()=>onLab(lab)}>{lab==='hand'?'Mão ao vivo':lab==='leg'?'Perna ao vivo':'Abrir Laboratório 3D'}</button>}</div>
      {subset.length>(region.limit??90)&&<small>A vista em grupo abre as primeiras {region.limit??90} estruturas; a lista abaixo mantém todo o grupo.</small>}
      <label>Filtrar nesta camada <input value={filter} placeholder="Nome em português, inglês ou latim" onChange={e=>{setFilter(e.target.value);setShown(16)}} /></label>
      <p aria-live="polite">{found.length} {found.length===1?'estrutura localizada':'estruturas localizadas'}</p>
      <ul className="atlas-guide-structures">{found.slice(0,shown).map(entry=><li key={entry.sourceId}>
        <button aria-pressed={entry.id===selected} onClick={()=>onView([entry.sourceId!],entry.id,labelFor(entry))}>{labelFor(entry)}</button>
      </li>)}</ul>
      {found.length>shown&&<button onClick={()=>setShown(v=>v+24)}>Mostrar mais estruturas</button>}
    </> : <output>{catalog.length?'Sem malhas desta camada no modelo selecionado. Escolha outra camada ou modelo.':'Carregando índice do modelo…'}</output>}
    {folder==='abdome'&&<details className="atlas-muscle-card"><summary>Dissecar abdome · modelo didático</summary>
      <p>Abra diretamente a camada. Incisões, segmentos e movimentos simulados não fazem parte da malha de referência e não representam um procedimento real.</p>
      <div className="atlas-guide-tabs">{abdominalDissection.map(([id,label])=><button key={id} onClick={()=>onAbdominalDissection(id)}>{label}</button>)}<button onClick={()=>onCase('PMC13855788-tc')}>Ver TC · exemplo do segmento VII</button></div>
    </details>}
    {muscle&&<div className="atlas-muscle-card"><h3>{muscle.name} · fixações e ação</h3>
      <dl><dt>Origem</dt><dd>{muscle.origin}</dd><dt>Inserção</dt><dd>{muscle.insertion}</dd><dt>Ação</dt><dd>{muscle.action}</dd></dl>
      <p>As fixações são descritas na ficha. A malha não marca as inserções milimetricamente.</p>
      <a href={muscle.source} target="_blank" rel="noreferrer">Referência · OpenStax</a></div>}
    <footer>
      <div className="atlas-guide-actions"><button onClick={()=>onImaging()}>Relacionar com DICOM</button>
      {folder==='abdome'&&<button onClick={()=>onUltrasound()}>Comparar com USG abdominal</button>}
      <button onClick={()=>onCase(folder==='encefalo'?'2604':folder==='superior'?'164685':undefined)}>Ver casos com imagem</button></div>
      <p>Malhas de referência não são a anatomia de um paciente. Cortes de 1 mm não aumentam a resolução da malha. O acervo não cobre todas as estruturas ou camadas.</p>
      <a href="/models/detailed/NOTICE" target="_blank" rel="noreferrer">Fontes e licenças das malhas</a>
    </footer>
  </section>;
}
