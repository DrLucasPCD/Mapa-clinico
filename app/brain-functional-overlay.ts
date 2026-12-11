import * as T from 'three';
import { brainPhase, brainRegions, brainRoleColor, type BrainOverlayState, type BrainRegion } from './brain-function';

const stable = { depthTest: false, depthWrite: false, toneMapped: false } as const;
const sceneUp = new T.Vector3(0, 1, 0);
const axes = [new T.Vector3(1, 0, 0), new T.Vector3(0, 1, 0), new T.Vector3(0, 0, 1)];
const turns = (a: number) => a * Math.PI * 2;

// This layer draws illustrative relationships, not reconstructed fibre tracts.
export function makeBrainFunctionalOverlay(centers: ReadonlyMap<string, T.Vector3>) {
  const group = new T.Group();
  group.name = 'Brain functional overlay (illustrative)';
  let resources: (T.BufferGeometry | T.Material)[] = [];
  let packets: { curve: T.Curve<T.Vector3>; mesh: T.Mesh; offset: number }[] = [];
  let key = '', last = 0, elapsed = 0;
  const noMotion = typeof window === 'undefined' ? null : window.matchMedia('(prefers-reduced-motion: reduce)');
  const anchor = (id: BrainRegion) => centers.get(brainRegions[id].mesh);
  const own = <R extends T.BufferGeometry | T.Material>(item: R): R => { resources.push(item); return item; };
  const paint = (color: string, opacity = 1) => own(new T.MeshBasicMaterial({
    ...stable, color, opacity, transparent: opacity < 1,
  }));
  const shape = (geo: T.BufferGeometry, material: T.Material, order: number) => {
    const mesh = new T.Mesh(own(geo), material);
    mesh.renderOrder = order;
    group.add(mesh);
    return mesh;
  };
  const pipe = (curve: T.Curve<T.Vector3>, radius: number, material: T.Material, order: number, segments = 24) =>
    shape(new T.TubeGeometry(curve, segments, radius, 6, false), material, order);
  const wipe = () => {
    group.clear();
    for (const resource of resources) resource.dispose();
    resources = [];
    packets = [];
  };

  const update = (state: BrainOverlayState | undefined, now: number, enabled: boolean) => {
    group.visible = Boolean(state && enabled);
    if (!state || !enabled) { last = 0; return; }
    const next = [state.scenario, state.phase, state.signals].join(':');
    if (next !== key) {
      key = next;
      elapsed = 0;
      last = now;
      wipe();
      const phase = brainPhase(state);
      for (const site of phase.sites) {
        const p = anchor(site.key);
        if (!p) continue;
        const focus = site.role === 'focus';
        const recovery = site.role === 'recovery';
        const interrupted = recovery || site.role === 'unreliable';
        const color = brainRoleColor(state.scenario, site.role);
        const core = paint(color);
        const field = paint(color, focus ? .17 : .13);
        const radius = focus ? .017 : .0115;
        shape(new T.SphereGeometry(radius, 22, 12), field, 51).position.copy(p);
        const ring = own(new T.TorusGeometry(radius, focus ? .00095 : .00065, 6, 36, interrupted ? turns(.72) : turns(1)));
        for (const [i, axis] of axes.entries()) {
          const orbit = new T.Mesh(ring, core);
          orbit.position.copy(p);
          orbit.quaternion.setFromUnitVectors(axes[2], axis);
          orbit.rotateZ(i * 1.1);
          orbit.renderOrder = 57;
          group.add(orbit);
        }
        if (!interrupted) shape(new T.IcosahedronGeometry(focus ? .006 : .0038, 0), core, 59).position.copy(p);
        if (!focus || !state.signals) continue;
        // Static, asymmetric sparks make the focal onset legible even before play.
        for (const [i, axis] of axes.entries()) {
          const cross = axes[(i + 1) % 3];
          for (const sign of [-1, 1]) {
            const spark = new T.CatmullRomCurve3([
              p.clone().addScaledVector(axis, sign * .007),
              p.clone().addScaledVector(axis, sign * .012).addScaledVector(cross, .0024),
              p.clone().addScaledVector(axis, sign * .017).addScaledVector(cross, -.0024),
              p.clone().addScaledVector(axis, sign * .0235).addScaledVector(cross, .002),
            ], false, 'catmullrom', .05);
            pipe(spark, .00115, core, 58, 9);
          }
        }
      }
      if (state.signals) for (const [i, [fromId, toId]] of phase.paths.entries()) {
        const from = anchor(fromId), to = anchor(toId);
        if (!from || !to || from.distanceToSquared(to) < 1e-10) continue;
        const seizure = state.scenario === 'seizure';
        const irregular = state.scenario === 'delirium' && phase.sites.some(site => site.role === 'unreliable');
        const color = brainRoleColor(state.scenario, seizure ? 'altered' : irregular ? 'unreliable' : 'active');
        const center = from.clone().lerp(to, .5);
        center.y += Math.min(.0235, from.distanceTo(to) * .27);
        const curve = new T.QuadraticBezierCurve3(from.clone(), center, to.clone());
        const outline = paint(color, .23);
        const base = paint(color, seizure ? .92 : .78);
        if (irregular) {
          for (let step = 0; step < 5; ++step) {
            const start = step * .2;
            pipe(new T.QuadraticBezierCurve3(curve.getPoint(start), curve.getPoint(start + .057), curve.getPoint(start + .114)), .00145, base, 54, 8);
          }
        } else {
          pipe(curve, seizure ? .0031 : .00235, outline, 52);
          pipe(curve, seizure ? .0016 : .00125, base, 54);
        }
        // Arrowheads show direction without requiring color or motion.
        const direction = curve.getTangent(.69).normalize();
        const arrow = shape(new T.ConeGeometry(seizure ? .0049 : .0036, .011, 12), base, 56);
        arrow.position.copy(curve.getPoint(.69));
        arrow.quaternion.setFromUnitVectors(sceneUp, direction);
        if (seizure) {
          const off = new T.Vector3().crossVectors(direction, sceneUp);
          if (off.lengthSq() < .01) off.set(1, 0, 0);
          off.normalize();
          for (const [offset, sign] of [[.32, 1], [.54, -1]] as const) {
            const stem = curve.getPoint(offset);
            const tip = stem.clone().addScaledVector(off, sign * .013).addScaledVector(direction, .013);
            const branch = new T.CatmullRomCurve3([stem,
              stem.clone().lerp(tip, .44).addScaledVector(sceneUp, .0045),
              stem.clone().lerp(tip, .71).addScaledVector(sceneUp, -.0018), tip], false, 'catmullrom', .06);
            pipe(branch, .0012, base, 55, 10);
          }
        }
        if (!irregular) for (let j = 0; j < (seizure ? 3 : 2); j++) {
          const mesh = shape(new T.CapsuleGeometry(seizure ? .0019 : .00145, .008, 3, 6),
            paint(seizure ? '#fae8ff' : '#ccfff3'), 58);
          packets.push({ curve, mesh, offset: (j * .31 + i * .14 + .12) % 1 });
        }
      }
    }
    if (state.animate && !noMotion?.matches && last > 0) elapsed += Math.min(85, now - last);
    last = now;
    for (const {curve, mesh, offset} of packets) {
      // Slow moving packets, unchanged light levels; no flashing or strobing.
      const t = (elapsed / 4600 + offset) % 1;
      const direction = curve.getTangent(t);
      mesh.position.copy(curve.getPoint(t));
      if (direction.lengthSq() > 0) mesh.quaternion.setFromUnitVectors(sceneUp, direction.normalize());
    }
  };
  const dispose = () => { wipe(); group.removeFromParent(); };
  return { group, update, dispose };
}
