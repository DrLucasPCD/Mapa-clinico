import * as T from 'three';
import type { ConductionStage } from './ecg-model';

// A single program for all tissues. Local coordinates are in metres, before
// morph targets, so detail stays attached during contraction and dissection.
export const tissueKinds = {
  organ: 0,
  muscle: 1,
  tendon: 2,
  bone: 3,
  cortex: 4,
  vessel: 5,
  lung: 6,
  nerve: 7,
  skin: 8,
  myocardium: 9,
  cartilage: 10,
} as const;
type Kind = keyof typeof tissueKinds;
export function tissueKind(
  system: string,
  id: string,
  path: string[] = [],
): Kind {
  if (/^(left|right)_(atrium|ventricle)$|papillary_muscle/.test(id))
    return 'myocardium';
  if (/leaflet|tendon|aponeurosis|fascia|ligament|retinaculum/.test(id))
    return 'tendon';
  if (/cartilage|bursa|meniscus/.test(id) || system === 'articular')
    return 'cartilage';
  if (system === 'cardiovascular') return 'vessel';
  if (system === 'nervous') return path[1] === 'Brain' ? 'cortex' : 'nerve';
  if (system === 'skeletal') return 'bone';
  if (system === 'muscular') return 'muscle';
  if (system === 'respiratory' && /lung|lobe|pulmon/.test(id)) return 'lung';
  if (system === 'regional' || system === 'integumentary') return 'skin';
  return 'organ';
}
const finish: Record<Kind, [string, number]> = {
  organ: ['#cf8976', 0.46],
  muscle: ['#b7473b', 0.48],
  bone: ['#ebd5ad', 0.67],
  cartilage: ['#cad9d5', 0.39],
  tendon: ['#efdfc9', 0.45],
  cortex: ['#dfaa98', 0.48],
  nerve: ['#ebc060', 0.49],
  myocardium: ['#a63532', 0.41],
  skin: ['#cf9677', 0.63],
  lung: ['#c77c80', 0.55],
  vessel: ['#c23336', 0.36],
};
export function tissueFinish(system: string, id: string, path: string[]) {
  const kind = tissueKind(system, id, path);
  const [base, roughness] = finish[kind];
  let color = base;
  if (kind === 'vessel' && /vein|venous|vena_|_sinus/.test(id))
    color = '#476da7';
  if (kind === 'organ') {
    if (/liver|hepatic_lobe/.test(id)) color = '#8f3932';
    else if (/gallbladder|bile_duct|cystic_duct/.test(id)) color = '#82924a';
    else if (/pancreas/.test(id)) color = '#df9b64';
    else if (/spleen/.test(id)) color = '#853f54';
    else if (/kidney|renal_cortex/.test(id)) color = '#a44237';
    // Muted study colors keep touching pelvic structures distinguishable,
    // without implying these hues encode pathology or exact in-vivo color.
    else if (/^(urinary_bladder|(?:fundus_of|neck_of|trigone_of)_bladder(?:_base|_dome)?)$/.test(id)) color = '#d8b38b';
    else if (/^(ureter_[lr]|ureteric_orifice_[lr]|urethra|renal_pelvis_[lr])$/.test(id)) color = '#e3cd9f';
    else if (/^rectum$|^(ascend|descend|transverse|sigmoid).*colon$/.test(id)) color = '#ad7461';
    else if (/^prostate$/.test(id)) color = '#bc798d';
    else if (/_of_uterus$/.test(id)) color = '#ce8f9d';
    else if (system === 'lymphatic') color = '#71a176';
    else if (system === 'reproductive') color = '#cd8590';
    else if (system === 'endocrine') color = '#d79458';
  }
  return { color, roughness };
}

export type Comparison = 'scan' | 'skeleton' | 'vessels' | 'organs' | 'deep';
export function inComparison(mode: Comparison, system: string, layer?: string) {
  if (mode === 'skeleton')
    return system === 'skeletal' || system === 'articular';
  if (mode === 'vessels') return system === 'cardiovascular';
  if (mode === 'organs')
    return ![
      'regional',
      'integumentary',
      'skeletal',
      'muscular',
      'articular',
      'nervous',
    ].includes(system);
  if (mode === 'deep')
    return !['frontal', 'parietal', 'temporal', 'occipital'].includes(
      layer ?? '',
    );
  return true;
}

export function surfaceControls() {
  return {
    split: { value: -1 },
    activation: { value: new T.Vector2(-1, 0) },
    opening: { value: 1 },
  };
}
export type SurfaceControls = ReturnType<typeof surfaceControls>;
export function showActivation(
  controls: SurfaceControls,
  stage?: ConductionStage | null,
) {
  controls.activation.value.set(stage?.index ?? -1, stage?.progress ?? 0);
}

// Power iteration on the covariance of a bounded sample follows the long
// direction of each oblique muscle instead of using one vertical stripe map.
export function longAxis(geometry: T.BufferGeometry) {
  const points = geometry.getAttribute('position');
  const stride = Math.max(1, Math.ceil(points.count / 192));
  const mean = new T.Vector3(),
    p = new T.Vector3();
  let n = 0;
  for (let i = 0; i < points.count; i += stride) {
    mean.add(p.fromBufferAttribute(points, i));
    n++;
  }
  mean.divideScalar(n || 1);
  let xx = 0,
    xy = 0,
    xz = 0,
    yy = 0,
    yz = 0,
    zz = 0;
  for (let i = 0; i < points.count; i += stride) {
    const { x, y, z } = p.fromBufferAttribute(points, i).sub(mean);
    xx += x * x;
    xy += x * y;
    xz += x * z;
    yy += y * y;
    yz += y * z;
    zz += z * z;
  }
  const matrix = new T.Matrix3().set(xx, xy, xz, xy, yy, yz, xz, yz, zz);
  const axis = new T.Vector3(
    xx >= yy && xx >= zz ? 1 : 0,
    yy > xx && yy >= zz ? 1 : 0,
    zz > xx && zz > yy ? 1 : 0,
  );
  for (let i = 0; i < 8; i++) axis.applyMatrix3(matrix).normalize();
  return axis.lengthSq() ? axis : axis.set(0, 1, 0);
}

const declarations = /* glsl */ `
varying vec3 restMM;
uniform vec3 fibreAxis;
uniform vec3 halfMM;
uniform float kind;
uniform float chamber;
uniform float teaching;
uniform float splitX;
uniform float halfVisible;
uniform float opening;
uniform vec2 activation;

float tissueHash(vec3 p) {
  p = fract(p * vec3(.1031,.1030,.0973));
  p += dot(p,p.yxz + 33.33);
  return fract((p.x+p.y)*p.z);
}
float grain3(vec3 p) {
  vec3 i = floor(p);
  vec3 t = fract(p);
  t = t*t*(3.-2.*t);
  vec3 d = vec3(1.,0.,0.);
  return mix(
    mix(mix(tissueHash(i),tissueHash(i+d.xyy),t.x),mix(tissueHash(i+d.yxy),tissueHash(i+d.xxy),t.x),t.y),
    mix(mix(tissueHash(i+d.yyx),tissueHash(i+d.xyx),t.x),mix(tissueHash(i+d.yxx),tissueHash(i+1.),t.x),t.y),
    t.z);
}
`;
const relief = /* glsl */ `
vec3 localP = restMM / halfMM;
vec3 deltaX = dFdx(restMM), deltaY = dFdy(restMM);
float mm = max(.001, max(length(deltaX),length(deltaY)));
float closeup = 1. - smoothstep(.18,1.25,mm);
float mottling = grain3(restMM * .14) - .5;
float heightField = 0.;
if (kind == 1. || kind == 2. || kind == 9. || kind == 7.) {
  vec3 axis = fibreAxis;
  if(kind == 9.) axis = normalize(vec3(.85,.54 + clamp(localP.x,-1.,1.)*.65,.32));
  vec3 radial = restMM - axis * dot(axis,restMM);
  vec3 strands = radial + restMM*.054 + vec3(mottling*.94);
  float bundle = grain3(strands*.52)-.5;
  heightField = bundle*.78 + closeup*(grain3(strands*2.4)-.5)*.53;
  diffuseColor.rgb *= 1. + heightField * vec3(.63,.92,1.) + .23*mottling;
  if(teaching > .5) {
    vec3 sweep = vec3(restMM.x + .38*restMM.y - .004*restMM.y*restMM.y,restMM.y*.13,restMM.z);
    float fibre = grain3(sweep*vec3(1.4,.75,.34))-.5;
    diffuseColor.rgb *= 1. + .65*mottling + .9*fibre;
    heightField += .84*fibre;
  }
} else {
  float pores = grain3(restMM * (kind == 6. ? 1.55 : 2.9)) - .5;
  heightField = .42*mottling + closeup*pores*(kind == 6. ? .98 : .38);
  diffuseColor.rgb *= 1. + heightField * (kind == 6. ? .67 : .39);
}
// Local relief only affects shading. Never move a measured vertex or an anatomical landmark.
vec3 dx = dFdx(-vViewPosition);
vec3 dy = dFdy(-vViewPosition);
vec3 a = cross(dy,normal), b = cross(normal,dx);
float det = dot(dx,a);
float bump = (kind == 5. || kind == 4.) ? .12 : .28;
vec3 grad = (dFdx(heightField)*a+dFdy(heightField)*b);
normal = normalize(normal - sign(det)*grad*bump*closeup*length(dx)/max(1e-10,abs(det)));
roughnessFactor = clamp(roughnessFactor - heightField*.17,.3,.85);
bool isScan = gl_FragCoord.x < splitX;
if (isScan && halfVisible < .5) discard;
if (chamber > 0. && opening < 1. && localP.z > opening) discard;
`;
const light = /* glsl */ `
float facing = abs(dot(normal,normalize(vViewPosition)));
float edge = pow(1.-min(1.,facing),2.8);
outgoingLight += edge*(.17*diffuseColor.rgb + vec3(.038,.033,.031));
if(teaching>.5 && kind==9.) {
  float deep = smoothstep(0.,23.,-restMM.z);
  outgoingLight *= mix(vec3(1.),vec3(.44,.32,.34),deep);
}
if (chamber > 0.) {
  if (opening < 1.) {
    if (!gl_FrontFacing) outgoingLight *= vec3(.65,.48,.46);
    outgoingLight += vec3(.44,.13,.057)*smoothstep(opening-.07,opening,localP.z);
  }
  float stepId = activation.x;
  float t = activation.y;
  bool atrial = chamber < 3.;
  bool recovery = stepId == 6.;
  if ((atrial && stepId == 1.) || (!atrial && (stepId == 5. || recovery))) {
    float distanceAlong = atrial ? .5 + .21*localP.x - .22*localP.y + (chamber==1. ? -.13 : .13)
      : .5 + .39*localP.y + .09*abs(localP.x);
    if (teaching > .5) distanceAlong = atrial ? .48 + .007*restMM.x - .005*(restMM.y-32.) : clamp((restMM.y+57.)*.013,0.,1.);
    float wave = (distanceAlong - mix(-.12,1.12,t)) * 6.5;
    vec3 hue = atrial ? vec3(1.,.43,.04) : recovery ? vec3(.20,.45,.57) : vec3(.14,.66,1.);
    outgoingLight += hue * exp(-wave*wave) * (.57 + heightField*.35);
  }
}
if (isScan) {
  float line = 1.-smoothstep(.025,.16,abs(fract(restMM.y*.36)-.5));
  outgoingLight = vec3(.015,.46,.62)*(.14 + .56*(1.-facing) + line*.22*closeup)
    + vec3(.12,.8,1.)*edge + .16*outgoingLight;
}
`;

export function styleSurface(
  mesh: T.Mesh,
  mat: T.MeshStandardMaterial,
  controls: SurfaceControls,
) {
  const { sourceId: id, sourcePath, anatomySystem: system } = mesh.userData;
  const kind = tissueKind(system, id, sourcePath);
  const chamber =
    [
      'right_atrium',
      'left_atrium',
      'right_ventricle',
      'left_ventricle',
    ].indexOf(id) + 1;
  const geometry = mesh.geometry;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const center = geometry.boundingBox!.getCenter(new T.Vector3());
  const half = geometry
    .boundingBox!.getSize(new T.Vector3())
    .multiplyScalar(500)
    .max(new T.Vector3(0.01, 0.01, 0.01));
  if (mesh.userData.teaching) center.set(0, 0, 0);
  const axis =
    kind === 'muscle' || kind === 'tendon' || kind === 'nerve'
      ? longAxis(geometry)
      : new T.Vector3(0, 1, 0);
  const halfVisible = { value: 1 };
  mat.customProgramCacheKey = () => 'anatomy-surface-v1';
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      restCenter: { value: center },
      halfMM: { value: half },
      fibreAxis: { value: axis },
      kind: { value: tissueKinds[kind] },
      teaching: { value: Number(!!mesh.userData.teaching) },
      chamber: { value: chamber },
      splitX: controls.split,
      halfVisible,
      opening: controls.opening,
      activation: controls.activation,
    });
    shader.vertexShader =
      'varying vec3 restMM; uniform vec3 restCenter;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nrestMM = (position - restCenter) * 1000.;',
      );
    shader.fragmentShader =
      declarations +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\n' + relief,
        )
        .replace(
          '#include <opaque_fragment>',
          light + '\n#include <opaque_fragment>',
        );
  };
  return { halfVisible, center, half, chamber };
}
