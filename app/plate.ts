import type { Mesh, Camera } from 'three';
import { Vector3 } from 'three';

const captions: Record<string, string> = {
  precentral_gyrus_r: 'Giro pré-central',
  postcentral_gyrus_r: 'Giro pós-central',
  superior_frontal_gyrus_r: 'Giro frontal superior',
  middle_frontal_gyrus_r: 'Giro frontal médio',
  supramarginal_gyrus_r: 'Giro supramarginal',
  parietal_branches_of_middle_cerebral_artery_r: 'Ramos parietais da ACM',
  superior_occipital_gyri_l: 'Giros occipitais superiores',
  middle_temporal_gyrus_l: 'Giro temporal médio',
  angular_gyrus_l: 'Giro angular',
  superior_parietal_lobule_l: 'Lóbulo parietal superior',
  occipital_pole_l: 'Polo occipital',
  inferior_temporal_gyrus_l: 'Giro temporal inferior',
  fifth_metacarpal_bone_r: '5º metacarpo',
  fourth_metacarpal_bone_r: '4º metacarpo',
  third_metacarpal_bone_r: '3º metacarpo',
  gallbladder: 'Vesícula biliar',
  liver: 'Fígado',
  duodenum: 'Duodeno',
  left_ventricle: 'Ventrículo esquerdo',
  superior_lobe_of_left_lung: 'Pulmão esquerdo',
  patella_l: 'Patela',
  rectus_femoris_r: 'Reto femoral',
  deltoid_muscle_r: 'Deltoide',
  colon: 'Cólon',
  tibia_l: 'Tíbia',
  thyroid_gland: 'Tireoide',
};
const overview = [
  'precentral_gyrus_r',
  'deltoid_muscle_r',
  'superior_lobe_of_left_lung',
  'left_ventricle',
  'transverse_colon',
  'rectus_femoris_r',
  'patella_l',
  'tibia_l',
];
export function anatomyPlate(
  host: HTMLElement,
  camera: Camera,
  meshes: Mesh[],
  ids: string[] | undefined,
  select: (id: string, label: string) => void,
) {
  const point = new Vector3();
  const rows = (ids ?? overview).slice(0, 10).flatMap((id, i) => {
    const m = meshes.find((x) => x.userData.sourceId === id);
    if (!m) return [];
    const label = captions[id] ?? m.userData.sourceName;
    const button = document.createElement('button'),
      line = document.createElement('i');
    button.type = 'button';
    button.textContent = label;
    button.title = label;
    button.onclick = () => select(m.userData.anatomyId, label);
    host.append(button, line);
    return [{ m, button, line, right: i % 2 === 1 }];
  });
  function draw() {
    const w = host.clientWidth,
      h = host.clientHeight;
    for (const side of [true, false]) {
      const list = rows
        .filter((row) => row.right === side)
        .flatMap((row) => {
          row.m.geometry
            .boundingBox!.getCenter(point)
            .applyMatrix4(row.m.matrixWorld)
            .project(camera);
          const hidden =
            !row.m.visible ||
            Math.abs(point.x) > 1 ||
            Math.abs(point.y) > 1 ||
            Math.abs(point.z) > 1;
          row.button.hidden = row.line.hidden = hidden;
          return hidden
            ? []
            : [
                {
                  ...row,
                  x: ((point.x + 1) * w) / 2,
                  y: ((1 - point.y) * h) / 2,
                },
              ];
        })
        .sort((a, b) => a.y - b.y);
      list.forEach(({ button, line, x, y }, i) => {
        const top = ((i + 0.55) * h) / list.length;
        const origin = side
          ? w - 6 - button.offsetWidth
          : 6 + button.offsetWidth;
        button.style[side ? 'right' : 'left'] = '6px';
        button.style.top = top + 'px';
        line.style.width = Math.hypot(x - origin, y - top) + 'px';
        line.style.transform =
          'translate(' +
          origin +
          'px,' +
          top +
          'px) rotate(' +
          Math.atan2(y - top, x - origin) +
          'rad)';
      });
    }
  }
  return { draw, dispose: () => host.replaceChildren() };
}
