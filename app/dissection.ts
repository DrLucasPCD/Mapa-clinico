import {abdominalContour,abdominalLayerPoint} from './abdomen';
import * as T from 'three';

export type Tool = 'orbit' | 'cut' | 'lift' | 'pressure' | 'clear';
export type Field = 'abdomen' | 'chest' | 'hand';
export type Detail =
  | Field
  | 'hepatic'
  | 'peritoneum'
  | 'foregut'
  | 'bowel'
  | 'vessels'
  | 'renal';
export type Surgery = {
  detail?: Detail;
  segment?: number;
  translucent?: boolean;
  onSegment?: (n: number) => void;
  deep?: boolean;
  tool: Tool;
  field: Field;
  width: number;
  undo: number;
  restart: number;
  onStatus: (note: string) => void;
};
export const fields: Record<Field, { center: number[]; height: number }> = {
  abdomen: { center: [0, 1.095, 0.065], height: 0.39 },
  chest: { center: [0, 1.32, 0.04], height: 0.39 },
  hand: { center: [-0.278, 0.76, 0.025], height: 0.29 },
};

// A curved teaching window, registered to the authored anterior torso. Each
// surface has its own index buffer so opening one never cuts the next one.
export function wall(field: Field) {
  const layers: T.Mesh[] = [];
  if (field === 'hand') return layers;
  const y = fields[field].center[1],
    half = field === 'abdomen' ? 0.143 : 0.159;
  const depth = field === 'abdomen' ? 0.13 : 0.135;
  const make = (
    id: string,
    name: string,
    geo: T.BufferGeometry,
    color: number,
    sys: string,
  ) => {
    const m = new T.Mesh(
      geo,
      new T.MeshStandardMaterial({ color, roughness: 0.5 }),
    );
    m.userData = {
      sourceId: id,
      sourceName: name,
      anatomyId: id,
      anatomySystem: sys,
      sourcePath: [],
      aliases: [],
    };
    m.name = name;
    layers.push(m);
  };
  for (const [i, label] of [
    'Pele',
    'Tecido subcutâneo',
    'Fáscia superficial',
  ].entries()) {
    const geo = new T.PlaneGeometry(half * 2, 0.34, 132, 164),
      p = geo.attributes.position;
    for (let j = 0; j < p.count; j++) {
      if(field==='abdomen'){
        const xyz=abdominalLayerPoint((p.getX(j)+half)/(2*half),(p.getY(j)+.17)/.34,i);
        p.setXYZ(j,xyz[0]*.001,xyz[1]*.001,xyz[2]*.001);
        continue;
      }
      const x = p.getX(j),
        dy = p.getY(j),
        f = x / half;
      const radii = 0.97 + 0.03 * Math.cos(dy * 20);
      const relief =
        i === 1
          ? 0.0012 * Math.sin(x * 470) * Math.cos(dy * 470)
          : 0.00035 * Math.sin(x * 173) * Math.sin(dy * 133);
      p.setXYZ(
        j,
        x * radii,
        dy + y,
        depth - 0.007 * i - 0.055 * f * f - 0.009 * (dy / 0.17) ** 2 + relief,
      );
    }
    geo.computeVertexNormals();
    make(
      'wall_' + i,
      label,
      geo,
      [0xc78865, 0xeeb957, 0xf2d2be][i],
      'integumentary',
    );
  }
  for (const sign of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const path = Array.from({ length: 14 }, (_, j) => {
        const dy = (j / 13 - 0.5) * (field==='abdomen'?.19+i*.018:.31)+(field==='abdomen'?(i-1.5)*.024:0),
          x = sign * (0.026 + 0.026 * i + 0.011 * Math.sin(j * 0.5 + i));
        return new T.Vector3(
          x,
          y + dy,
          field==='abdomen'?(abdominalContour(x*1000,(y+dy)*1000)-10)*.001
          : depth - 0.003 - 0.055 * (x / half) ** 2 - 0.009 * (dy / 0.17) ** 2,
        );
      });
      make(
        'sub_vessel_' + sign + '_' + i,
        'Vaso superficial · esquema',
        new T.TubeGeometry(new T.CatmullRomCurve3(path), 56, field==='abdomen'?.0007:.0015, 9, false),
        field==='abdomen'?(i%2?0x64404a:0x565e71):i % 2 ? 0x753239 : 0x415c87,
        'cardiovascular',
      );
    }
  return layers;
}

// Return a new triangle list. The rest coordinates and normals are untouched.
// Distance to a stroke segment prevents gaps on fast mouse movements.
export function excise(
  geo: T.BufferGeometry,
  a: T.Vector3,
  b: T.Vector3,
  r: number,
) {
  const idx = geo.index;
  if (!idx) return null;
  const p = geo.attributes.position,
    ab = b.clone().sub(a),
    len = ab.lengthSq(),
    v = new T.Vector3(),
    keep = [];
  for (let i = 0; i < idx.count; i += 3) {
    const x = idx.getX(i),
      y = idx.getX(i + 1),
      z = idx.getX(i + 2);
    v.set(
      (p.getX(x) + p.getX(y) + p.getX(z)) / 3,
      (p.getY(x) + p.getY(y) + p.getY(z)) / 3,
      (p.getZ(x) + p.getZ(y) + p.getZ(z)) / 3,
    ).sub(a);
    const t = len ? T.MathUtils.clamp(v.dot(ab) / len, 0, 1) : 0;
    if (v.addScaledVector(ab, -t).lengthSq() > r * r) keep.push(x, y, z);
  }
  return keep.length === idx.count ? null : keep;
}
type Stroke = {
  mesh: T.Mesh;
  previous: T.BufferAttribute | null;
  lifted: boolean;
  bleed?: T.Group;
  at: number;
  stopped?: boolean;
};
export function dissection(
  canvas: HTMLCanvasElement,
  camera: T.Camera,
  group: T.Group,
  meshes: T.Mesh[],
  state: () => Surgery | undefined,
) {
  const ray = new T.Raycaster(),
    mouse = new T.Vector2(),
    strokes: Stroke[] = [];
  const sphere = new T.SphereGeometry(1, 14, 10),
    red = new T.MeshStandardMaterial({ color: 0x870a17, roughness: 0.19 });
  let active: Stroke | undefined,
    last: T.Vector3 | undefined,
    pointer = -1;
  let undo = state()?.undo,
    restart = state()?.restart;
  const update = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    mouse.set(
      (2 * (e.clientX - rect.left)) / rect.width - 1,
      1 - (2 * (e.clientY - rect.top)) / rect.height,
    );
    ray.setFromCamera(mouse, camera);
  };
  function erase(s: Stroke) {
    if (s.lifted) s.mesh.userData.lifted = false;
    else s.mesh.geometry.setIndex(s.previous);
    s.bleed?.removeFromParent();
  }
  function move(e: PointerEvent) {
    const cfg = state();
    if (
      !cfg ||
      pointer !== e.pointerId ||
      !active ||
      !last ||
      cfg.tool !== 'cut'
    )
      return;
    update(e);
    const m = active.mesh;
    const hit = ray.intersectObject(m, false)[0];
    if (!hit) return;
    const next = hit.point;
    if (next.distanceTo(last) > 0.065) {
      last = next;
      return;
    }
    const keep = excise(m.geometry, last, next, cfg.width * 0.0005);
    if (!keep) return;
    m.geometry.setIndex(keep);
    last = next;
    if (
      !active.bleed &&
      [
        'muscular',
        'cardiovascular',
        'integumentary',
        'digestive',
        'respiratory',
        'urinary',
      ].includes(m.userData.anatomySystem) &&
      m.userData.sourceId !== 'wall_2'
    ) {
      const bleed = new T.Group();
      group.add(bleed);
      active.bleed = bleed;
      bleed.position.copy(next);
      bleed.position.z += 0.001;
      const vascular = m.userData.anatomySystem === 'cardiovascular';
      for (let i = 0; i < (vascular ? 14 : 6); i++)
        bleed.add(new T.Mesh(sphere, red));
      cfg.onStatus(m.name + ' · sangramento ilustrativo');
    } else if (active.bleed) active.bleed.position.copy(next);
  }
  function down(e: PointerEvent) {
    const cfg = state();
    if (!cfg || cfg.tool === 'orbit' || e.button !== 0 || pointer !== -1)
      return;
    update(e);
    if (cfg.tool === 'pressure' || cfg.tool === 'clear') {
      const nearest = strokes
        .filter((s) => s.bleed)
        .map((s) => ({ s, dist: ray.ray.distanceToPoint(s.bleed!.position) }))
        .sort((a, b) => a.dist - b.dist)[0];
      if (!nearest || nearest.dist > 0.035) {
        cfg.onStatus('Toque junto à origem do sangramento.');
        return;
      }
      nearest.s.stopped = true;
      if (cfg.tool === 'clear') {
        nearest.s.bleed!.removeFromParent();
        nearest.s.bleed = undefined;
      }
      cfg.onStatus(
        cfg.tool === 'clear'
          ? 'Campo limpo'
          : 'Compressão aplicada · fluxo interrompido',
      );
      return;
    }
    const hit = ray.intersectObjects(
      meshes.filter((m) => m.visible && !m.userData.lifted),
      false,
    )[0];
    if (!hit || !(hit.object instanceof T.Mesh)) {
      cfg.onStatus('Toque em uma superfície visível.');
      return;
    }
    const mesh = hit.object;
    if (strokes.length >= 45) {
      cfg.onStatus('Reinicie o campo ou desfaça uma etapa.');
      return;
    }
    active = {
      mesh,
      previous: mesh.geometry.index,
      lifted: cfg.tool === 'lift',
      at: performance.now(),
    };
    strokes.push(active);
    if (active.lifted) {
      mesh.userData.lifted = true;
      cfg.onStatus('Camada afastada · ' + mesh.name);
      active = undefined;
      return;
    }
    last = hit.point;
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    cfg.onStatus('Incisão · ' + mesh.name);
    move(e);
  }
  function up(e?: PointerEvent) {
    if (e && e.pointerId !== pointer) return;
    if (active && active.mesh.geometry.index === active.previous) strokes.pop();
    active = undefined;
    pointer = -1;
    last = undefined;
  }
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  function tick(time: number) {
    const cfg = state();
    if (!cfg) return;
    if (cfg.restart !== restart || cfg.undo !== undo) {
      up();
      if (cfg.restart !== restart) {
        while (strokes.length) erase(strokes.pop()!);
        cfg.onStatus('Campo restaurado');
      } else if (strokes.length) {
        erase(strokes.pop()!);
        cfg.onStatus('Última intervenção desfeita');
      }
      restart = cfg.restart;
      undo = cfg.undo;
    }
    for (const s of strokes)
      if (s.bleed && !s.stopped) {
        const seconds = Math.max(0, time - s.at) / 1000;
        s.bleed.children.forEach((cell, i) => {
          const phase = (seconds * 0.48 + i / s.bleed!.children.length) % 1;
          const r =
            (s.bleed!.children.length > 8 ? 0.0037 : 0.0023) *
            Math.min(1, seconds * 4);
          cell.position.set(
            r * Math.sin(i * 4.7 + phase),
            -Math.min(seconds, 1) * 0.022 * phase * phase,
            0.001 + phase * r,
          );
          cell.scale.set(r, r * (1 + phase * 0.65), r * 0.72);
        });
      }
  }
  return {
    tick,
    dispose() {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
      sphere.dispose();
      red.dispose();
    },
  };
}

export const detailLabels = {
  hepatic: Array.from({ length: 8 }, (_, i) => 'couinaud_' + (i + 1)),
  peritoneum: [
    'fold_greater',
    'fold_gastrocolic',
    'fold_lesser',
    'fold_falciform',
    'fold_mesentery',
    'stomach',
    'transverse_colon',
    'jejunum',
    'ileum',
  ],
  foregut: [
    'stomach',
    'pylorus',
    'duodenum',
    'pancreas',
    'spleen',
    'splenic_artery',
    'pancreatic_duct',
    'common_bile_duct',
  ],

  abdomen: [
    'right_hepatic_duct',
    'left_hepatic_duct',
    'gallbladder',
    'common_hepatic_duct',
    'cystic_artery',
    'cystic_duct',
    'common_bile_duct',
    'pancreatic_duct',
  ],
  chest: [
    'trachea',
    'left_main_bronchus',
    'right_main_bronchus',
    'superior_lobar_bronchus_l',
    'middle_lobar_bronchus_r',
    'lingular_bronchus_l',
    'inferior_lobar_bronchus_r',
    'inferior_lobar_bronchus_l',
  ],
  hand: [
    'scaphoid_r',
    'median_nerve_r',
    'palmar_arch_r',
    'superficial_1_1_r',
    'pulley_1_1_r',
    'deep_2_2_r',
    'digital_artery_3_2_r',
    'ulnar_nerve_r',
  ],
  bowel: [
    'duodenum',
    'jejunum',
    'ileum',
    'cecum',
    'appendix',
    'ascending_colon',
    'transverse_colon',
    'descending_colon',
    'sigmoid_colon',
    'rectum',
  ],
  vessels: [
    'celiac_trunk',
    'portal_vein',
    'splenic_vein',
    'superior_mesenteric_artery',
    'superior_mesenteric_vein',
    'inferior_mesenteric_artery',
    'common_iliac_artery_r',
  ],
  renal: [
    'renal_pelvis_l',
    'major_calyx_2_r',
    'minor_calyx_0_0_l',
    'left_renal_artery',
    'right_renal_vein',
    'ureter_l',
    'bladder',
  ],
};
export function inDetail(field: Detail, id: string, system: string) {
  if (field === 'hepatic')
    return /^(couinaud_|segmental_portal_|hepatic_vein_|portal_vein|right_portal_branch|left_portal_branch)/.test(
      id,
    );
  if (field === 'foregut')
    return (
      detailLabels.foregut.includes(id) ||
      id.includes('gastroepiploic') ||
      [
        'celiac_trunk',
        'left_gastric_artery',
        'common_hepatic_artery',
        'gastroduodenal_artery',
      ].includes(id)
    );
  if (field === 'peritoneum')
    return (
      detailLabels.peritoneum.includes(id) ||
      [
        'liver',
        'ascending_colon',
        'descending_colon',
        'superior_mesenteric_artery',
        'duodenum',
      ].includes(id) ||
      id.includes('intestinal_branch')
    );
  if (field === 'hand')
    return (
      id.endsWith('_r') &&
      /^(scaphoid|lunate|triquetrum|pisiform|trapezium|trapezoid|capitate|hamate|thenar|hypothenar|palmar_common|palmar_fork|palmar_deep|lumbrical_|lateral_band_|interosseous_|palmar_arch|median_nerve|ulnar_nerve|finger_|joint_\d|deep_\d|extensor_\d|superficial_\d|split_\d|pulley_|digital_)|metacarpal_bone/.test(
        id,
      )
    );
  if (field === 'bowel')
    return (
      detailLabels.bowel.includes(id) || ['stomach', 'pylorus'].includes(id)
    );
  if (field === 'vessels')
    return (
      system === 'cardiovascular' &&
      /intestinal_branch|portal|splenic|mesenteric|iliac|colic|hepatic|gastric|gastroduodenal|celiac|abdominal_aorta|inferior_vena_cava|renal/.test(
        id,
      )
    );
  if (field === 'renal') return system === 'urinary' || id.includes('_renal_');

  if (field === 'chest')
    return system === 'respiratory' && !id.endsWith('_lung');
  if (field === 'abdomen')
    return (
      id.endsWith('_duct') ||
      id === 'gallbladder' ||
      id === 'cystic_artery' ||
      id.includes('hepatic_artery')
    );
  return true;
}
