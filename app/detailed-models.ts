import { tissueFinish } from './anatomy-surface';
import { heartMaterial, isHeartStructure } from './heart-model';
import { detailedAliases } from './detailed-catalog';
import * as THREE from 'three';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export type DetailedModelVariant = 'male' | 'female';

export type DetailedManifestOrgan = {
  organ_id: string;
  name_en: string;
  ta2_latin: string;
  system: string;
  mesh_file: string;
  node: string;
  path: string[];
};

export type DetailedManifest = {
  version: number;
  gender_model: DetailedModelVariant;
  license: string;
  attribution: string;
  credit: string;
  source?: Record<string, unknown>;
  systems: Array<{ system: string; organ_count: number; load_on_start: boolean }>;
  organs: DetailedManifestOrgan[];
};

const BASE = '/models/detailed/';
const TARGET_HEIGHT = 1.743;
const MALE_SOURCE_HEIGHT = 1.74372258190752;
const SCALE = TARGET_HEIGHT / MALE_SOURCE_HEIGHT;

/** Static metadata for model pickers; structure names are available from loadDetailedManifest. */
export const DETAILED_MODEL_CATALOG = {
  male: {
    label: 'Male whole body',
    manifestUrl: `${BASE}manifest.json`,
    structureCount: 3478,
    license: 'CC-BY-SA-4.0',
    source: 'Z-Anatomy / BodyParts3D (DBCLS)',
    systems: ['articular', 'cardiovascular', 'digestive', 'endocrine', 'lymphatic', 'muscular', 'nervous', 'regional', 'renal', 'reproductive', 'respiratory', 'skeletal'],
    sourceBounds: { min: [-0.340059, -0.000382, -0.165944], max: [0.340059, 1.74334, 0.154378] },
  },
  female: {
    label: 'Female trunk',
    manifestUrl: `${BASE}manifest_female.json`,
    structureCount: 264,
    license: 'CC-BY-4.0',
    source: 'NIH Human Reference Atlas / Visible Human Female (NLM)',
    systems: ['cardiovascular', 'digestive', 'integumentary', 'lymphatic', 'renal', 'reproductive', 'skeletal'],
    sourceBounds: { min: [-0.166996, -0.052087, -0.182455], max: [0.149842, 0.717912, 0.089364] },
  },
} as const;

// One immutable metre transform per reference dataset. The female
// offset is the original median alignment of 66 homologous structures;
// all meshes retain their relative positions and physical scale.
const detailedOffset=(variant:DetailedModelVariant)=>variant==='male'
  ?new THREE.Vector3(0,0.0003824472868535467,0.005783102513088)
  :new THREE.Vector3(0.008577220142603874,0.8434303684788143,0.04654541239142418);
export function detailedModelBounds(variant:DetailedModelVariant){
  const {min,max}=DETAILED_MODEL_CATALOG[variant].sourceBounds;
  const offset=detailedOffset(variant);
  return new THREE.Box3(new THREE.Vector3(...min).add(offset).multiplyScalar(SCALE),
    new THREE.Vector3(...max).add(offset).multiplyScalar(SCALE));
}
const manifestCache = new Map<DetailedModelVariant, Promise<DetailedManifest>>();

export function loadDetailedManifest(variant: DetailedModelVariant): Promise<DetailedManifest> {
  const cached = manifestCache.get(variant);
  if (cached) return cached;
  const promise = fetch(DETAILED_MODEL_CATALOG[variant].manifestUrl).then(async (response) => {
    if (!response.ok) throw new Error(`Detailed anatomy manifest failed (HTTP ${response.status}).`);
    return (await response.json()) as DetailedManifest;
  });
  manifestCache.set(variant, promise);
  promise.catch(() => manifestCache.delete(variant));
  return promise;
}

export type DetailedCatalogEntry = {
  id: string;
  name: string;
  system: string;
  objectCount: 1;
  sourceId: string;
  sourceName: string;
  sourceFile: string;
  aliases: string[];
};

/** Search/catalog rows without paying the cost of loading any GLB geometry. */
export async function getDetailedCatalog(variant: DetailedModelVariant): Promise<DetailedCatalogEntry[]> {
  const manifest = await loadDetailedManifest(variant);
  return manifest.organs.map((organ) => ({
    id: organ.organ_id.replace(/_l$/, '_left').replace(/_r$/, '_right').replace(/_/g, '-'),
    name: organ.name_en,
    system: organ.system === 'renal' ? 'urinary' : organ.system,
    objectCount: 1,
    sourceId: organ.organ_id,
    sourceName: organ.node,
    sourceFile: organ.mesh_file,
    aliases: aliasesForDetailedStructure(organ),
  }));
}

function slug(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\(left\)|\.l$/g, ' left')
    .replace(/\(right\)|\.r$/g, ' right')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

/** Legacy Atlas names plus hierarchy-derived aliases used by lessons and search. */
export function aliasesForDetailedStructure(organ: DetailedManifestOrgan): string[] { return detailedAliases(organ); }

export function detailedStructureMatches(mesh: THREE.Object3D, selection: string): boolean {
  if (!selection) return false;
  if (selection === 'heart') return isHeartStructure(String(mesh.userData.anatomyId));
  const [base, side] = selection.split('@');
  const wantedSide = side === 'left' || side === 'right' ? side : '';
  const values = [String(mesh.userData.anatomyId || ''), ...(mesh.userData.aliases || [])];
  return values.some((value) => value.includes(base) && (!wantedSide || value.endsWith(`-${wantedSide}`)));
}

function loadGlb(loader: GLTFLoader, url: string): Promise<THREE.Group> {
  return new Promise((resolve, reject) => loader.load(url, (gltf) => resolve(gltf.scene), undefined, reject));
}

/** Independent anatomical surface: never registered to the study model. */
export async function loadStandaloneSkin(url:string):Promise<THREE.Group>{
  const raw=await loadGlb(new GLTFLoader(),url);
  raw.updateMatrixWorld(true);
  const root=new THREE.Group();
  raw.traverse(object=>{
    if(!(object instanceof THREE.Mesh))return;
    const geometry=object.geometry.clone().applyMatrix4(object.matrixWorld);
    const mesh=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({color:0xbb8e79,roughness:.72,metalness:0}));
    mesh.name='Pele';
    mesh.userData={sourceId:'fma7163',anatomyId:'fma7163',sourceName:'Pele de referência · BodyParts3D',anatomySystem:'integumentary',aliases:[],sourcePath:[]};
    root.add(mesh);
    object.geometry.dispose();
    (Array.isArray(object.material)?object.material:[object.material]).forEach(m=>m.dispose());
  });
  return root;
}

/** Load one complete atlas and return independent meshes in legacy metre coordinates. */
export async function loadDetailedModel(
  variant: DetailedModelVariant,
  onProgress?: (message: string) => void,
  only?: readonly string[],
  onlySystem?: string,
  includeSkeleton=false,
  cancelled?:()=>boolean,
): Promise<THREE.Group> {
  onProgress?.('Carregando catálogo anatômico…');
  const manifest = await loadDetailedManifest(variant);
  const organs = manifest.organs.filter(organ => (!only || only.includes(organ.organ_id) || (includeSkeleton&&organ.system==='skeletal')) && (!onlySystem || (organ.system==='renal'?'urinary':organ.system)===onlySystem));
  const files = [...new Set(organs.map((organ) => organ.mesh_file))].sort();
  const draco = new DRACOLoader();
  draco.setDecoderPath(`${BASE}draco/`);
  draco.preload();
  const loader = new GLTFLoader().setDRACOLoader(draco);
  const scenes: THREE.Group[] = [];
  const disposeSourceScenes=()=>scenes.forEach(scene=>scene.traverse(object=>{
    if(!(object instanceof THREE.Mesh))return;
    object.geometry.dispose();
    (Array.isArray(object.material)?object.material:[object.material]).forEach(material=>material.dispose());
  }));
  try {
    for (let index = 0; index < files.length; index += 1) {
      if(cancelled?.())throw new DOMException('Atlas view replaced','AbortError');
      onProgress?.(`Carregando anatomia detalhada • ${Math.round((index / files.length) * 100)}%`);
      scenes.push(await loadGlb(loader, `${BASE}${files[index]}`));
    }
    if(cancelled?.())throw new DOMException('Atlas view replaced','AbortError');
  } catch(error) {
    disposeSourceScenes();throw error;
  } finally {
    draco.dispose();
  }

  const nodes = new Map<string, THREE.Mesh>();
  for (let index = 0; index < scenes.length; index += 1) {
    const scene = scenes[index];
    scene.updateMatrixWorld(true);
    scene.traverse((object) => {
      if (object instanceof THREE.Mesh) nodes.set(`${files[index]}\0${object.name}`, object);
    });
  }

  const offset = detailedOffset(variant);
  const root = new THREE.Group();
  root.name = `detailed-${variant}`;
  root.userData = {
    variant,
    license: manifest.license,
    attribution: manifest.attribution,
    credit: manifest.credit,
    orientation: 'Y-up; anterior +Z; patient left +X',
    sourceBounds: DETAILED_MODEL_CATALOG[variant].sourceBounds,
  };

  const missing: string[] = [];
  for (const organ of organs) {
    const source = nodes.get(`${organ.mesh_file}\0${organ.node}`)
      ?? nodes.get(`${organ.mesh_file}\0${THREE.PropertyBinding.sanitizeNodeName(organ.node)}`);
    if (!source) {
      missing.push(organ.node);
      continue;
    }
    const geometry = source.geometry.clone();
    geometry.applyMatrix4(source.matrixWorld);
    geometry.translate(offset.x, offset.y, offset.z);
    geometry.scale(SCALE, SCALE, SCALE);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const material = new THREE.MeshStandardMaterial({
      ...tissueFinish(organ.system, organ.organ_id, organ.path), ...heartMaterial(organ.organ_id),
    });
    const mesh = new THREE.Mesh(geometry, material);
    const canonicalId = organ.organ_id.replace(/_l$/, '_left').replace(/_r$/, '_right').replace(/_/g, '-');
    mesh.name = organ.name_en;
    mesh.userData = {
      anatomyId: canonicalId,
      isEnvelope: organ.system === 'regional' || organ.system === 'integumentary' || /(?:^|_)fascia(?:_|$)/.test(organ.organ_id),
      anatomySystem: organ.system === 'renal' ? 'urinary' : organ.system,
      sourceName: organ.name_en,
      sourceId: organ.organ_id,
      sourceNode: organ.node,
      ta2Latin: organ.ta2_latin,
      aliases: aliasesForDetailedStructure(organ),
      sourceFile: organ.mesh_file,
      sourcePath: organ.path,
      modelVariant: variant,
    };
    root.add(mesh);
  }
  if (missing.length) throw new Error(`${variant} detailed atlas is missing ${missing.length} manifest meshes (first: ${missing[0]}).`);
  // GLTFLoader's source scenes are no longer rendered after their geometry and
  // materials have been cloned and baked into the flat group.
  disposeSourceScenes();
  root.updateMatrixWorld(true);
  onProgress?.('');
  return root;
}
