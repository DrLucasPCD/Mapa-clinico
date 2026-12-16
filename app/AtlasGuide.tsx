import {pelvicTracks,pelvicTerms,pelvisComparisons,urinaryJourney} from './atlas-pelvis';
import {regionalTracks,regionalTerms,regionalReading} from './regional-planes';
import {useState} from 'react';
import {atlasFolders, matchingAtlasGuide,abdominalTerms,abdominalNotes,abdominalDissection} from './atlas-guide';
import type {Detail} from './dissection';
import type {UltrasoundCaseId} from './ultrasound-data';
import type {DetailedCatalogEntry,DetailedModelVariant} from './detailed-catalog';
import {anatomyDisplayName} from './anatomy-details';
import {abdominalTracks,presentAbdominalStructures} from './abdominal-planes';
import {muscleCard} from './atlas-muscle-guide';
import './atlas-guide.css';
type Props = {
  initialFolder?:string;
  onFolderChange?:(folder:string)=>void;
  model:DetailedModelVariant;
  catalog:DetailedCatalogEntry[];
  selected:string;
  onView:(ids:string[],id:string,label:string,frame?:boolean)=>void;
  onModel:(next:DetailedModelVariant)=>void;
  onCase:(id?:string)=>void;
  onImaging:()=>void;
  onSplImaging:()=>void;
  onAbdominalDissection:(detail:Detail)=>void;
  onUltrasound:(id?:UltrasoundCaseId)=>void;
  onLab:(kind:'hand'|'leg'|'heart'|'brain')=>void;
};
const labelFor=(e:DetailedCatalogEntry)=>{
  if(e.sourceId&&pelvicTerms[e.sourceId])return pelvicTerms[e.sourceId];
  if(e.sourceId&&regionalTerms[e.sourceId])return regionalTerms[e.sourceId];
  const muscle=muscleCard(e.sourceId);
  if(muscle)return muscle.name+' · '+(e.id.endsWith('-left')?'esquerdo':e.id.endsWith('-right')?'direito':e.name);
  return abdominalTerms[e.sourceId??'']??anatomyDisplayName(e.id,e.name,e.sourceId);
};
export default function AtlasGuide({initialFolder='abdome',onFolderChange,model,catalog,selected,onView,onModel,onCase,onImaging,onSplImaging,onLab,onAbdominalDissection,onUltrasound}:Props) {
  const [folder,setFolder]=useState(initialFolder);
  const [group,setGroup]=useState(0);
  const [planeIndex,setPlaneIndex]=useState(0);
  const [shown,setShown]=useState(16);
  const [filter,setFilter]=useState('');
  const node=atlasFolders[folder];
  const region=node.groups[group];
  const subset=matchingAtlasGuide(catalog,region);
  const muscle=muscleCard(catalog.find(e=>e.id===selected)?.sourceId);
  const query=filter.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
  const found=subset.filter(entry=>!query||[labelFor(entry),entry.name,entry.latin].filter(Boolean).join(' ')
    .normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().includes(query));
  const pelvis=folder==='pelve'&&group===0;
  const renal=folder==='abdome'&&group===7;
  const track=pelvis?pelvicTracks[model]:renal?{...abdominalTracks.renal,planes:[...abdominalTracks.renal.planes,...urinaryJourney(model)]}:folder==='abdome'?abdominalTracks[group===1?'biliopancreatico':group===3?'celiaco':group===7?'renal':group===6?'peritoneo':group===8?'parede':'']:model==='male'?regionalTracks[folder]?.[group]:undefined;
  const activePlane=track?.planes[Math.min(planeIndex,track.planes.length-1)];
  const planeEntries=presentAbdominalStructures(catalog,activePlane?.structures??[]);
  const unavailable=activePlane?.structures.filter(id=>!catalog.some(entry=>entry.sourceId===id))??[];
  const showPlane=(entries:DetailedCatalogEntry[], title:string)=>
    onView(entries.map(entry=>entry.sourceId!), '', title);
  const lab=folder==='encefalo'?'brain':folder==='coracao'?'heart':folder==='superior'?'hand':folder==='inferior'?'leg':null;
  return <section className="atlas-guide card" aria-labelledby="atlas-guide-title">
    <header><small>ATLAS · ACERVO ANATÔMICO</small><h2 id="atlas-guide-title" tabIndex={-1}>Encontre estruturas em 3D</h2>
    <p>Escolha uma região e uma camada. A vista abre as malhas da seleção, sem carregar o corpo inteiro.</p></header>
    <label>Modelo anatômico <select value={model} onChange={e=>onModel(e.target.value==='female'?'female':'male')}>
      <option value="male">Masculino · corpo inteiro</option><option value="female">Feminino · tronco e pelve</option>
    </select></label>
    <label>Região <select value={folder} onChange={e=>{setFolder(e.target.value);onFolderChange?.(e.target.value);setGroup(0);setPlaneIndex(0);setShown(16);setFilter('')}}>
      {Object.entries(atlasFolders).map(([key,value])=><option key={key} value={key}>{value.label}</option>)}
    </select></label>
    <p>{node.description}</p>
    <div className="atlas-guide-tabs" aria-label="Camadas da região">
      {node.groups.map((g,i)=>{
        const count=matchingAtlasGuide(catalog,g).length;
        return <button key={g.label} aria-pressed={i===group} onClick={()=>{setGroup(i);setPlaneIndex(0);setShown(16);setFilter('')}}>{g.label} <span>{count}</span></button>;
      })}
    </div>
    {folder==='abdome'&&<p className="atlas-abdominal-note">{abdominalNotes[group]}</p>}
    {model==='female'&&regionalTracks[folder]&&<button onClick={()=>onModel('male')}>Abrir roteiro no modelo masculino</button>}
    {track&&activePlane&&<section id="atlas-plane-current" tabIndex={-1} className="atlas-plane" aria-label={track.title}>
      <h3>{track.title}</h3>
      <ol className="atlas-plane-steps" aria-label="Planos do roteiro">
        {track.planes.map((plane,index)=><li key={plane.title}><button type="button" aria-current={index===planeIndex?'step':undefined} onClick={()=>setPlaneIndex(index)}>{index+1}. {plane.title}</button></li>)}
      </ol>
      <p>{activePlane.relation}</p>
      <div className="atlas-guide-actions">
        {folder==='abdome'&&group===1&&<button type="button" onClick={()=>onUltrasound('27525')}>Ver cálculo na vesícula · USG</button>}
        {folder==='abdome'&&group===6&&<button type="button" onClick={()=>onUltrasound('64279')}>Ver janela hepatorrenal · FAST</button>}
        <button type="button" disabled={!planeEntries.length} onClick={()=>showPlane(planeEntries,activePlane.title)}>{planeEntries.some(entry=>entry.id===selected)?'Voltar ao conjunto':'Mostrar conjunto no corpo'}</button>
        <button type="button" disabled={!planeEntries.length} onClick={()=>onView(planeEntries.map(entry=>entry.sourceId!), '',activePlane.title,true)}>Focar conjunto</button>
      </div>
      <ul className="atlas-guide-structures" aria-label="Estruturas do plano">
        {planeEntries.map(entry=><li key={entry.id}><button type="button" aria-pressed={selected===entry.id} onClick={()=>onView([entry.sourceId!],entry.id,labelFor(entry))}>{labelFor(entry)}</button></li>)}
      </ul>
      <p className="atlas-plane-availability" aria-live="polite">{planeEntries.length ? `${planeEntries.length} malhas neste plano do modelo escolhido.` : 'Nenhuma malha deste plano no modelo escolhido.'}</p>
      {unavailable.length>0&&<details className="atlas-plane-missing"><summary>Faltam {unavailable.length} neste modelo</summary><ul>{unavailable.map(id=><li key={id}>{abdominalTerms[id]??id.replace(/_/g,' ')}</li>)}</ul><p>Trocar o modelo pode mostrar outras malhas. Os dois acervos nunca são sobrepostos.</p></details>}
      {activePlane.missing&&<p>{activePlane.missing}</p>}
      {'pmid' in activePlane&&activePlane.pmid&&<p><a href={'https://pubmed.ncbi.nlm.nih.gov/'+activePlane.pmid+'/'} target="_blank" rel="noreferrer">Estudo deste plano · PubMed {activePlane.pmid}</a></p>}
      {!pelvis&&folder!=='abdome'&&<p><a href={regionalReading(folder,group)} target="_blank" rel="noreferrer">Leitura anatômica · OpenStax</a></p>}
      {(pelvis||renal)&&<p><a href={activePlane&&'reading' in activePlane&&activePlane.reading?activePlane.reading:pelvis?pelvisComparisons.transport:pelvisComparisons.kidney} target="_blank" rel="noreferrer">Comparar anatomia · OpenStax</a></p>}
      <a href={track.source} target="_blank" rel="noreferrer">{pelvis?(model==='female'?'Acervo de referência · NIH HRA':'Acervo de referência · Z-Anatomy'):folder==='abdome'?'Referência anatômica · OpenStax':'Catálogo de malhas · Z-Anatomy / BodyParts3D'}</a>
    </section>}
    {subset.length ? <>
      <div className="atlas-guide-actions"><button type="button" onClick={()=>onView(subset.slice(0,region.limit??90).map(e=>e.sourceId!), '', region.label)}>Mostrar grupo no corpo</button>
      {lab&&<button onClick={()=>onLab(lab)}>{lab==='hand'?'Mão ao vivo':lab==='leg'?'Perna ao vivo':'Abrir Laboratório 3D'}</button>}</div>
      {subset.length>(region.limit??90)&&<small>A vista em grupo abre as primeiras {region.limit??90} estruturas; a lista abaixo mantém todo o grupo.</small>}
      <label>Filtrar nesta camada <input value={filter} placeholder="Nome em português, inglês ou latim" onChange={e=>{setFilter(e.target.value);setShown(16)}} /></label>
      <p aria-live="polite">{found.length} {found.length===1?'estrutura localizada':'estruturas localizadas'}</p>
      <ul className="atlas-guide-structures">{found.slice(0,shown).map(entry=><li key={entry.sourceId}>
        <button aria-pressed={entry.id===selected} onClick={()=>onView([entry.sourceId!],entry.id,labelFor(entry))}>{labelFor(entry)}</button>
      </li>)}</ul>
      {found.length>shown&&<button onClick={()=>setShown(v=>v+24)}>Mostrar mais estruturas</button>}
    </> : <output>{catalog.length?'Sem malhas desta camada no modelo selecionado. Escolha outra camada ou modelo.':'Carregando índice do modelo…'}</output>}
    {folder==='abdome'&&<div className="atlas-guide-actions"><button onClick={onSplImaging}>Explorar TC e órgãos do mesmo exame · SPL</button></div>}
    {folder==='abdome'&&<details className="atlas-muscle-card"><summary>Simulador de incisão · abdômen didático</summary>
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
