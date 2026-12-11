import * as T from 'three';
import { brainPhase, brainRegions, brainRoleColor, type BrainOverlayState, type BrainRegion } from './brain-function';

/** Illustrative nodes positioned on real atlas mesh bounds; edges are schematic. */
export function makeBrainFunctionalOverlay(centers: ReadonlyMap<string, T.Vector3>) {
  const group = new T.Group();
  group.name = 'Brain functional overlay (illustrative)';
  const sharedSphere = new T.SphereGeometry(.00375, 16, 10);
  const sharedParticle = new T.SphereGeometry(.002, 12, 8);
  let paths: { curve: T.QuadraticBezierCurve3; dot: T.Mesh }[] = [];
  let key = '';
  let last = 0;
  let elapsed = 0;
  const anchors = (id: BrainRegion) => centers.get(brainRegions[id].mesh);
  const wipe = () => {
    for (const object of [...group.children]) {
      if (object instanceof T.Line) object.geometry.dispose();
      if (object instanceof T.Line || object instanceof T.Mesh) (object.material as T.Material).dispose();
      group.remove(object);
    }
    paths = [];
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
        const p = anchors(site.key);
        if (!p) continue;
        const material = new T.MeshBasicMaterial({ color: brainRoleColor(state.scenario, site.role), depthTest: false, depthWrite: false });
        const point = new T.Mesh(sharedSphere, material);
        point.position.copy(p);
        point.renderOrder = 55;
        group.add(point);
      }
      if (state.signals) for (const [fromId, toId] of phase.paths) {
        const from = anchors(fromId);
        const to = anchors(toId);
        if (!from || !to || from.distanceToSquared(to) < 1e-10) continue;
        const middle = from.clone().lerp(to, .5);
        middle.y += Math.min(.024, from.distanceTo(to) * .22);
        const curve = new T.QuadraticBezierCurve3(from.clone(), middle, to.clone());
        const color = brainRoleColor(state.scenario, state.scenario === 'seizure' ? 'altered' : state.scenario === 'delirium' ? 'unreliable' : 'active');
        const line = new T.Line(new T.BufferGeometry().setFromPoints(curve.getPoints(21)),
          new T.LineBasicMaterial({ color, opacity: .65, transparent: true, depthTest: false, depthWrite: false }));
        const dot = new T.Mesh(sharedParticle, new T.MeshBasicMaterial({ color: '#f7ffff', depthTest: false, depthWrite: false }));
        line.renderOrder = 54;
        dot.renderOrder = 56;
        group.add(line, dot);
        paths.push({ curve, dot });
      }
    }
    if (state.animate && last > 0) elapsed += Math.min(100, now - last);
    last = now;
    paths.forEach(({ curve, dot }, i) => {
      // Slow single markers, never full-field flashes or amplitude claims.
      curve.getPoint((elapsed / 3100 + i * .28) % 1, dot.position);
    });
  };
  const dispose = () => { wipe(); sharedSphere.dispose(); sharedParticle.dispose(); group.removeFromParent(); };
  return { group, update, dispose };
}
