import * as T from 'three';
import { diffuse, patterns, type Effect } from './disease-model';

// Atlas GLBs are baked into a shared coordinate system, Y up and left = +X.
// Anchor by vertex so a picked site survives rotation, rescaling and comparison.
export function diseaseGeometry(mesh: T.Mesh, lateral: boolean) {
  const geo = mesh.geometry;
  const pos = geo.getAttribute('position');
  const rest = pos.clone();
  const normals = geo.getAttribute('normal').clone();
  geo.computeBoundingBox();
  const box = geo.boundingBox!.clone(),
    center = box.getCenter(new T.Vector3());
  const size = box.getSize(new T.Vector3());
  const span = Math.max(size.x, size.y, size.z);
  const candidate = center.clone();
  if (lateral) candidate.x = box.min.x;
  else candidate.z = box.max.z;
  const point = new T.Vector3();
  let initial = 0,
    best = Infinity;
  for (let i = 0; i < pos.count; i++) {
    const score = point
      .fromBufferAttribute(rest, i)
      .distanceToSquared(candidate);
    if (score < best) {
      initial = i;
      best = score;
    }
  }
  const material = mesh.material as T.MeshStandardMaterial;
  const tint = { value: new T.Color() },
    intensity = { value: 0 },
    radius = { value: 0 },
    origin = { value: new T.Vector3() };
  const compile = material.onBeforeCompile.bind(material);
  material.customProgramCacheKey = () => 'anatomy-disease-v1';
  material.onBeforeCompile = (shader, renderer) => {
    compile(shader, renderer);
    Object.assign(shader.uniforms, {
      focusColor: tint,
      focusAmount: intensity,
      focusRadius: radius,
      focusCenter: origin,
    });
    shader.fragmentShader =
      'uniform vec3 focusColor,focusCenter; uniform float focusAmount,focusRadius;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    float r = length(restMM - focusCenter)/max(.001,focusRadius);
    float border = r + .065*sin(restMM.x*.55)*cos(restMM.y*.79) + .05*sin(restMM.z*.71);
    float halo = (1. - smoothstep(.48,1.13,border))*focusAmount;
    outgoingLight = mix(outgoingLight, focusColor*(.48+dot(outgoingLight,vec3(.33))), halo);
    outgoingLight += focusColor * .45 * focusAmount * (1.-smoothstep(.0,.047,abs(border-.9)));
    #include <opaque_fragment>`,
      );
  };
  const blob = new T.Mesh(
    new T.SphereGeometry(1, 48, 32),
    new T.MeshStandardMaterial({ side: T.FrontSide }),
  );
  const unit = blob.geometry.getAttribute('position').clone();
  blob.visible = false;
  mesh.add(blob);
  let key = '';
  function update(effect: Effect) {
    const { kind, anchor, amount } = effect;
    const next = [kind, anchor, amount].join(':');
    if (key === next) return;
    key = next;
    const t = T.MathUtils.clamp(amount / 100, 0, 1);
    const index =
      anchor !== undefined && anchor >= 0 && anchor < rest.count
        ? anchor
        : initial;
    const focus = new T.Vector3().fromBufferAttribute(rest, index);
    const isScale = diffuse(kind);
    const field = span * (0.04 + 0.29 * t);
    const scale =
      1 + (kind === 'enlarge' ? 0.31 : kind === 'atrophy' ? -0.35 : 0) * t;
    for (let i = 0; i < pos.count; i++) {
      point.fromBufferAttribute(rest, i);
      if (t && isScale) point.sub(center).multiplyScalar(scale).add(center);
      if (t && kind === 'swelling') {
        const distance = point.distanceToSquared(focus) / (field * field);
        point.addScaledVector(
          newNormal.fromBufferAttribute(normals, i),
          field * 0.28 * t * Math.exp(-2 * distance),
        );
      }
      pos.setXYZ(i, point.x, point.y, point.z);
    }
    pos.needsUpdate = true;
    if (t && kind === 'swelling') geo.computeVertexNormals();
    else {
      for (let i = 0; i < pos.count; i++)
        geo
          .getAttribute('normal')
          .setXYZ(i, normals.getX(i), normals.getY(i), normals.getZ(i));
      geo.getAttribute('normal').needsUpdate = true;
    }
    geo.computeBoundingBox();
    geo.computeBoundingSphere();
    tint.value.set(patterns[kind].color);
    origin.value.copy(focus).sub(center).multiplyScalar(1000);
    radius.value = 1000 * (isScale ? span * 3 : field);
    intensity.value = isScale
      ? t * 0.48
      : Math.min(1, t * 3) *
        (kind === 'ischemia' || kind === 'swelling' ? 0.95 : 0.42);
    blob.visible = t > 0 && ['cyst', 'bleed', 'mass'].includes(kind);
    if (!blob.visible) return;
    blob.position.copy(focus);
    blob.scale.setScalar(span * (0.018 + t * (kind === 'mass' ? 0.092 : 0.15)));
    const cyst = kind === 'cyst';
    blob.material.color.copy(tint.value);
    blob.material.roughness = cyst ? 0.18 : 0.45;
    blob.material.transparent = cyst;
    blob.material.opacity = cyst ? 0.8 : 1;
    blob.material.depthWrite = !cyst;
    const surface = blob.geometry.getAttribute('position');
    for (let i = 0; i < surface.count; i++) {
      const { x, y, z } = point.fromBufferAttribute(unit, i);
      const noise =
        Math.sin(x * 8 + y * 3) * Math.cos(z * 9 - y * 3) +
        0.5 * Math.sin(x * 12 + z * 9);
      const factor = 1 + noise * (cyst ? 0 : kind === 'bleed' ? 0.17 : 0.072);
      surface.setXYZ(
        i,
        x * factor,
        y * factor * (kind === 'bleed' ? 0.76 : 1),
        z * factor,
      );
    }
    surface.needsUpdate = true;
    blob.geometry.computeVertexNormals();
    blob.geometry.computeBoundingSphere();
  }
  const newNormal = new T.Vector3();
  return {
    update,
    dispose() {
      mesh.remove(blob);
      blob.material.dispose();
      blob.geometry.dispose();
    },
  };
}
