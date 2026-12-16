import * as T from 'three';
import asset from './hand-skin-asset.ts';
import {createHand} from './hand-model.ts';
import {preset} from './hand-motion.ts';

export function createHandRig(){
  const rig=createHand();
  // Each skeleton needs the inverse bind matrices of the same neutral pose.
  rig.pose(preset(0));
  const skin=createContinuousSkin(rig.root,rig.jointGroups);
  rig.parts.push(skin);
  return {...rig,skin};
}
const decode = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
export function createContinuousSkin(root: T.Bone, groups: T.Bone[][]) {
  const g = new T.BufferGeometry();
  const verts = new Int16Array(decode(asset.positions).buffer);
  const pos = Float32Array.from(verts, (v) => v / 64);
  const indices = decode(asset.indices),
    rawWeights = decode(asset.weights);
  const weights = Float32Array.from(rawWeights);
  for (let i = 0; i < weights.length; i += 4) {
    const total =
      weights[i] + weights[i + 1] + weights[i + 2] + weights[i + 3] || 1;
    for (let k = 0; k < 4; k++) weights[i + k] /= total;
  }
  g.setIndex(
    new T.BufferAttribute(new Uint16Array(decode(asset.triangles).buffer), 1),
  );
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('color', new T.BufferAttribute(decode(asset.colors), 3, true));
  g.setAttribute('skinIndex', new T.BufferAttribute(indices, 4));
  g.setAttribute('skinWeight', new T.BufferAttribute(weights, 4));
  g.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.75,
    metalness: 0,
  });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec3 vSkinRest;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvSkinRest=position;',
      );
    shader.fragmentShader =
      'varying vec3 vSkinRest;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      // Microscopic grains remain attached to rest-space skin during motion.
      vec3 q=vSkinRest;
      float grain=sin(q.x*13.1+q.y*3.4)*sin(q.y*12.7+q.z*9.7)*sin(q.z*16.3+q.x*2.9);
      float ridges=sin(q.y*15.7+sin(q.x*.5)*2.5)*smoothstep(3.,12.,q.z);
      float bump=.012*grain+.007*ridges;
      vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
      vec3 tx=cross(dy,normal),ty=cross(normal,dx);
      float denom=dot(dx,tx);
      normal=normalize(abs(denom)*normal-sign(denom)*(dFdx(bump)*tx+dFdy(bump)*ty));
      diffuseColor.rgb*=.991+.017*grain+.012*ridges;
    `,
      );
  };
  // Default attached skin bind subtracts the current root so presentation
  // handedness/orbit still applies once, after skeletal deformation.
  const mesh = new T.SkinnedMesh(g, mat);
  mesh.userData = {
    id: 'continuous_skin',
    label: 'Pele',
    system: 'skin',
    layer: 'Pele',
    digit: -1,
  };
  mesh.frustumCulled = false;
  root.add(mesh);
  mesh.bind(new T.Skeleton([root, ...groups.flat()]));
  return mesh;
}
