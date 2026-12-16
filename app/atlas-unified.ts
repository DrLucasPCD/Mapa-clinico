/** Unified source assembly is a visibility filter, not spatial registration. */
export type AtlasUnifiedFilter = {
  systems?: readonly string[];
  structures?: readonly string[];
  system?: string;
};
export type UnifiedEntry = {
  sourceId?:string;
  id?:string;
  aliases?: readonly string[];
  system: string;
  sourceFile?: string;
  envelope?: boolean;
};
const canonical=(id:string)=>id.trim().toLowerCase().replace(/_l$/, '_left').replace(/_r$/, '_right').replace(/_/g,'-');
const normalizedSystems=(item?:string)=>item==='renal'?'urinary':item;
export function unifiedFilter(filter:AtlasUnifiedFilter) {
  const systems=filter.systems!==undefined ? new Set(filter.systems.map(normalizedSystems))
    :filter.system&&filter.system!=='all'?new Set([normalizedSystems(filter.system)]):null;
  const structures=filter.structures===undefined?null:new Set(filter.structures.map(canonical));
  const cache=new WeakMap<UnifiedEntry,boolean>();
  return (entry:UnifiedEntry) => {
    const existing=cache.get(entry);
    if(existing!==undefined)return existing;
    const system=normalizedSystems(entry.system);
    const matches=(!systems||systems.has(system))&&(structures
      ? [entry.sourceId??'',entry.id??'',...entry.aliases??[]].some(id=>structures.has(canonical(id)))
      : !entry.envelope||Boolean(systems?.has(system)));
    cache.set(entry,matches);
    return matches;
  };
}
export function keyForAtlasScope(ids?:readonly string[]) {
  return ids===undefined?'all':JSON.stringify([...new Set(ids)].sort());
}
export function pendingUnifiedFiles(
  catalog: readonly UnifiedEntry[],
  filter: AtlasUnifiedFilter,
  loaded: ReadonlySet<string>,
  failed: ReadonlySet<string>,
): string[]{
  const match=unifiedFilter(filter);
  return [...new Set(catalog.filter(entry=>entry.sourceFile&&match(entry)).map(entry=>entry.sourceFile!))]
    .filter(file=>!loaded.has(file)&&!failed.has(file))
    .sort((a,b)=>(a.startsWith('skeletal_')?-1:b.startsWith('skeletal_')?1:a.localeCompare(b)));
}
