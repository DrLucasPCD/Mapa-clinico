import {
  abdominalMuscle,
  foregut,
  hepaticVolumes,
  liverSegments,
  peritonealFold,
  portalEnds,
} from './abdomen';
import { createHand } from './hand-model';
import * as T from 'three';

// Original teaching geometry. Coordinates in mm, standing, +X to patient left.
// Each organ has its own rest mesh. No GLB, radiology or patient data as input.
type Point = [number, number, number];
const v = ([x, y, z]: Point) => new T.Vector3(x, y, z);
const palette = {
  skeletal: 0xe9d5b2,
  muscular: 0xae413a,
  cardiovascular: 0xc92632,
  nervous: 0xe8ae94,
  respiratory: 0xd18783,
  digestive: 0xd78065,
  urinary: 0x9d4941,
  endocrine: 0xc25a47,
  reproductive: 0xe59b87,
};
type System = keyof typeof palette;
export function clinicalBody(female = false) {
  const body = new T.Group();
  body.name = 'Corpo clínico · modelo didático';
  const bone = 'skeletal',
    muscle = 'muscular',
    blood = 'cardiovascular',
    nerve = 'nervous',
    gut = 'digestive',
    air = 'respiratory';
  const vein = 0x316697,
    cord = 0xedbf57;
  function add(
    id: string,
    label: string,
    sys: System,
    g: T.BufferGeometry,
    color: number = palette[sys],
  ) {
    g.scale(0.001, 0.001, 0.001);
    if(!g.userData.sharedNormals)g.computeVertexNormals();
    g.computeBoundingBox();
    const m = new T.Mesh(
      g,
      new T.MeshStandardMaterial({
        color:g.hasAttribute('color')?0xffffff:color,
        vertexColors:g.hasAttribute('color'),
        roughness: sys === bone ? 0.61 : 0.43,
      }),
    );
    m.name = label;
    m.userData = {
      sourceId: id,
      sourceName: label,
      anatomySystem: sys,
      anatomyId: id
        .replace(/_l$/, '_left')
        .replace(/_r$/, '_right')
        .replaceAll('_', '-'),
      sourcePath: sys === nerve ? ['', 'Brain'] : [],
      aliases: [],
      isEnvelope: false,
    };
    body.add(m);
    return m;
  }
  // Warped ellipsoid with a continuous seam, for soft tissue and bony landmarks.
  function form(
    id: string,
    label: string,
    sys: System,
    c: Point,
    r: Point,
    color?: number,
    angle = 0,
    shape = '',
  ) {
    const g = new T.SphereGeometry(
        1,
        shape === 'brain' ? 100 : 40,
        shape === 'brain' ? 72 : 28,
      ),
      p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        s = 1;
      if (shape === 'skull') {
        const socket = Math.exp(
          -((Math.abs(x) - 0.426) ** 2 / 0.055 + (y + 0.37) ** 2 / 0.086),
        );
        z *= 1 - 0.46 * socket;
        x *= 1 + 0.17 * y;
      }
      if (shape === 'brain') {
        const a = 4 * x + 2 * Math.sin(4 * y) + z,
          b = 5 * z + 1.4 * Math.sin(5 * x) + 2 * y;
        const f =
          Math.sin(a * 2.7) +
          Math.sin(b * 3.6) +
          Math.cos(12 * y + 2 * Math.sin(6 * z));
        s =
          1 - 0.075 * Math.exp(-5 * f * f) + 0.012 * Math.sin(18 * x + 10 * z);
      }
      if (shape === 'lung') {
        x *= 1 - 0.32 * y;
        z *= 1 - 0.24 * y;
        y += 0.15 * x;
      }
      if (shape === 'kidney') {
        x -=
          Math.sign(c[0]) *
          0.42 *
          Math.exp(-11 * y * y - 3 * z * z) *
          Math.min(x * Math.sign(c[0]), 0);
      }
      if (shape === 'spleen') {
        // Curved diaphragmatic face and a shallower visceral hilar side.
        x*=.84+.18*y;
        z*=.80+.14*y;
        if(x<0)x+=.29*Math.exp(-8*y*y-4*z*z)*(-x);
        y+=.11*z;
      }
      if (shape === 'heart') {
        x *= 1 + 0.35 * y;
        z *= 1 + 0.29 * y;
      }
      if (shape === 'gut') s += 0.038 * Math.cos(24 * y);
      p.setXYZ(i, x * r[0] * s, y * r[1] * s, z * r[2] * s);
    }
    g.rotateZ(angle);
    g.translate(...c);
    return add(id, label, sys, g, color);
  }
  // Swept surface with varying calibre, using a parallel-transport frame.
  function tract(
    id: string,
    label: string,
    sys: System,
    points: Point[],
    r: number,
    color?: number,
    profile = 'tube',
    depth = 1,
  ) {
    const curve = new T.CatmullRomCurve3(points.map(v)),
      n = Math.max(24, points.length * 7);
    const g = new T.TubeGeometry(
        curve,
        n,
        1,
        profile === 'tube' ? 10 : 20,
        false,
      ),
      p = g.attributes.position;
    const a = new T.Vector3(),
      b = new T.Vector3();
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      curve.getPointAt(t, a);
      let k =
        profile === 'bone'
          ? 0.7 + 0.63 * Math.exp(-((Math.min(t, 1 - t) * 10) ** 2))
          : profile === 'muscle'
            ? 0.105 + 0.9 * Math.sin(Math.PI * t) ** 0.68
            : 1;
      if (profile === 'bone' && (i === 0 || i === n)) k = 0.001;
      for (let j = 0; j <= g.parameters.radialSegments; j++) {
        const ix = i * (g.parameters.radialSegments + 1) + j;
        b.fromBufferAttribute(p, ix)
          .sub(a)
          .multiplyScalar(k * r);
        b.z *= depth;
        b.add(a);
        p.setXYZ(ix, b.x, b.y, b.z);
      }
    }
    add(id, label, sys, g, color);
  }
  const hips = female ? 104 : 91,
    arm = female ? 178 : 196;
  for (const d of [-1, 1]) {
    const suffix = d > 0 ? '_l' : '_r',
      side = d > 0 ? ' · E' : ' · D',
      word = d > 0 ? 'left' : 'right';
    const pt = (x: number, y: number, z: number): Point => [d * x, y, z];
    function link(
      id: string,
      label: string,
      a: Point,
      b: Point,
      r: number,
      sys: System = bone,
      z = 1,
    ) {
      tract(
        id + suffix,
        label + side,
        sys,
        [pt(...a), pt(...b)],
        r,
        undefined,
        sys === bone ? 'bone' : 'muscle',
        z,
      );
      if (sys === bone && r > 10)
        for (const [i, end] of [a, b].entries())
          form(id + '_end_' + i + suffix, label + side, sys, pt(...end), [
            r * 1.33,
            r,
            r * 1.29,
          ]);
    }
    link('femur', 'Fêmur', [hips, 913, -10], [83, 500, 4], 21);
    link('tibia', 'Tíbia', [78, 464, 4], [84, 84, 0], 17);
    link('fibula', 'Fíbula', [108, 451, -3], [109, 78, -8], 8);
    form(
      'patella' + suffix,
      'Patela' + side,
      bone,
      pt(83, 477, 35),
      [23, 26, 13],
    );
    form(
      'ilium' + suffix,
      'Ílio' + side,
      bone,
      pt(hips - 22, 967, -47),
      [63, 94, 24],
      undefined,
      -d * 0.46,
    );
    tract(
      'pubis' + suffix,
      'Púbis' + side,
      bone,
      [pt(hips, 938, -15), pt(70, 874, 28), pt(12, 901, 46), pt(0, 909, 46)],
      15,
    );
    form(
      'calcaneus' + suffix,
      'Calcâneo' + side,
      bone,
      pt(91, 39, -16),
      [30, 31, 47],
    );
    form('talus' + suffix, 'Tálus' + side, bone, pt(91, 64, 17), [30, 25, 35]);
    const elbow = arm + 38,
      wrist = arm + 87;
    link('humerus', 'Úmero', [arm, 1408, -4], [elbow, 1110, -13], 16);
    link('radius', 'Rádio', [elbow + 15, 1088, 6], [wrist + 13, 852, 29], 9);
    link('ulna', 'Ulna', [elbow - 13, 1086, -9], [wrist - 11, 852, 14], 9);
    tract(
      'clavicle' + suffix,
      'Clavícula' + side,
      bone,
      [
        pt(10, 1425, 71),
        pt(82, 1432, 65),
        pt(142, 1441, 28),
        pt(arm, 1430, -3),
      ],
      9,
    );
    form(
      'scapula' + suffix,
      'Escápula' + side,
      bone,
      pt(124, 1350, -84),
      [54, 91, 13],
      undefined,
      -d * 0.43,
    );
    // Bake the articulated laboratory hand into atlas space, one selectable mesh per structure.
    for (const [key, name, shift] of [
      ['radial', 'radial', 17],
      ['ulnar', 'ulnar', -18],
    ] as const)
      tract(
        key + '_artery' + suffix,
        'Artéria ' + name + side,
        blood,
        [
          pt(elbow - 16, 1100, 28),
          pt(elbow + shift + 18, 985, 32),
          pt(wrist + shift, 857, 38),
          pt(wrist + shift, 828, 40),
          pt(wrist + (shift > 0 ? 24 : -22), shift > 0 ? 805 : 818, 41),
        ],
        2.5,
      );
    const hand = createHand();
    hand.pose(
      Array.from({ length: 5 }, (_, i) => ({
        angles: [0, 0, 0],
        spread: [36, 7, 0, -7, -13][i],
      })),
    );
    const place = new T.Matrix4()
      .makeScale(d, -1, 1)
      .setPosition(d * wrist, 850, 25);
    for (const m of hand.parts) {
      const { id, label, system } = m.userData;
      m.material.dispose();
      if (system === 'skin') {
        m.geometry.dispose();
        continue;
      }
      const g = m.geometry.applyMatrix4(m.matrixWorld).applyMatrix4(place);
      if (d > 0 && g.index)
        for (let k = 0; k < g.index.count; k += 3) {
          const b = g.index.getX(k + 1);
          g.index.setX(k + 1, g.index.getX(k + 2));
          g.index.setX(k + 2, b);
        }
      add(id + suffix, label + side, system, g, m.material.color.getHex());
    }
    for (const [id, name, x, z] of [
      ['navicular', 'Navicular', 78, 47],
      ['cuboid', 'Cuboide', 109, 54],
      ['medial_cuneiform', 'Cuneiforme medial', 63, 68],
      ['intermediate_cuneiform', 'Cuneiforme intermédio', 80, 68],
      ['lateral_cuneiform', 'Cuneiforme lateral', 96, 68],
    ] as const)
      form(id + suffix, name + side, bone, pt(x, 42, z), [10, 12, 12]);
    tract(
      'achilles' + suffix,
      'Tendão calcâneo' + side,
      muscle,
      [pt(91, 220, -21), pt(91, 109, -22), pt(91, 54, -46)],
      6,
      0xe3c79e,
    );
    for (const sign of [-1, 1]) {
      const medial = sign < 0;
      const arc: Point[] = Array.from({ length: 14 }, (_, k) => {
        const a = -1.9 + (k * 3.8) / 13;
        return pt(
          81 + sign * (13 + 10 * Math.cos(a)),
          482,
          4 + 18 * Math.sin(a),
        );
      });
      tract(
        (medial ? 'medial' : 'lateral') + '_meniscus' + suffix,
        (medial ? 'Menisco medial' : 'Menisco lateral') + side,
        bone,
        arc,
        3.7,
        0xaed1cb,
      );
    }
    tract(
      'acl' + suffix,
      'Ligamento cruzado anterior' + side,
      bone,
      [pt(80, 470, 14), pt(85, 483, 2), pt(92, 497, -6)],
      3.8,
      0xffedcc,
    );
    tract(
      'pcl' + suffix,
      'Ligamento cruzado posterior' + side,
      bone,
      [pt(78, 469, -12), pt(76, 482, -4), pt(71, 496, 8)],
      4,
      0xe9dfc2,
    );
    tract(
      'patellar_ligament' + suffix,
      'Ligamento patelar' + side,
      bone,
      [pt(83, 464, 41), pt(81, 448, 33), pt(79, 427, 18)],
      7,
      0xe7cfab,
      'tube',
      0.43,
    );
    for (let j = 0; j < 5; j++) {
      const tx = 90 + (j - 2) * 16;
      link(
        'metatarsal_' + j,
        'Metatarso ' + (j + 1),
        [89 + (j - 2) * 12, 41, 70],
        [tx, 26, 141 - j * 4],
        6.6,
      );
      let z = 144 - j * 4;
      for (let k = 0; k < (j === 0 ? 2 : 3); k++) {
        const l = 19 - k * 4;
        link(
          'toe_' + j + '_' + k,
          'Falange ' +
            (k === 0 ? 'proximal' : j === 0 || k === 2 ? 'distal' : 'média') +
            ' · ' +
            (j === 0 ? 'hálux' : j + 1 + 'º dedo do pé'),
          [tx, 23, z],
          [tx, 19, z + l],
          5 - k * 0.7,
        );
        z += l + 2;
      }
    }
    for (let j = 0; j < 12; j++) {
      const y = 1420 - j * 22,
        w = 98 + 55 * Math.sin(j * 0.245),
        front = 85 - 16 * Math.cos(0.5 * j);
      const points = [
        pt(12, y, -87),
        pt(w * 0.68, y - 4, -94),
        pt(w, y - 23, -27),
        pt(w * 0.83, y - 49, 48),
      ];
      if (j < 10)
        points.push(
          pt(
            j < 7 ? 13 : 18 + (j - 6) * 19,
            y - 37 + (j > 6 ? (j - 6) * 13 : 0),
            front,
          ),
        );
      tract(
        'rib_' + (j + 1) + suffix,
        'Costela ' + (j + 1) + side,
        bone,
        points,
        5.7,
        0xe4c6a0,
        'tube',
        0.9,
      );
    }
    // Separate fusiform muscle bellies, tapered to their attachment sites.
    link(
      'deltoid_muscle',
      'Deltoide',
      [arm - 25, 1450, -1],
      [arm + 20, 1280, 13],
      51,
      muscle,
      1.08,
    );
    link(
      'biceps_brachii',
      'Bíceps braquial',
      [arm, 1385, 19],
      [elbow + 10, 1080, 16],
      34,
      muscle,
    );
    link(
      'triceps_brachii',
      'Tríceps braquial',
      [arm, 1397, -25],
      [elbow, 1096, -33],
      35,
      muscle,
    );
    for (let j = -1; j < 2; j++)
      link(
        'forearm_flexor_' + j,
        'Flexores do antebraço',
        [elbow + j * 23, 1110, 13],
        [wrist + j * 13, 840, 31],
        17,
        muscle,
        1.5,
      );
    link(
      'rectus_femoris',
      'Reto femoral',
      [hips, 947, 39],
      [83, 510, 32],
      41,
      muscle,
      0.84,
    );
    link(
      'vastus_lateralis',
      'Vasto lateral',
      [hips + 27, 907, 7],
      [100, 505, 21],
      43,
      muscle,
      1.13,
    );
    link(
      'vastus_medialis',
      'Vasto medial',
      [hips - 15, 838, 18],
      [60, 496, 30],
      33,
      muscle,
    );
    link(
      'adductor_longus',
      'Adutor longo',
      [20, 894, 19],
      [70, 636, -6],
      34,
      muscle,
    );
    link(
      'biceps_femoris',
      'Bíceps femoral',
      [hips, 894, -57],
      [99, 472, -30],
      50,
      muscle,
    );
    form(
      'gluteus_maximus' + suffix,
      'Glúteo máximo' + side,
      muscle,
      pt(hips - 19, 907, -82),
      [80, 101, 56],
    );
    for (const i of [1, -1])
      link(
        'gastrocnemius_' + i,
        'Gastrocnêmio',
        [86 + i * 21, 477, -34],
        [92, 154, -39],
        29,
        muscle,
        1.45,
      );
    link(
      'tibialis_anterior',
      'Tibial anterior',
      [105, 445, 17],
      [83, 66, 35],
      24,
      muscle,
    );
    link(
      'sternocleidomastoid',
      'Esternocleidomastóideo',
      [58, 1570, -25],
      [21, 1424, 54],
      13,
      muscle,
    );
    link(
      'trapezius',
      'Trapézio',
      [16, 1530, -66],
      [arm, 1400, -40],
      26,
      muscle,
    );
    add('external_oblique'+suffix,'Oblíquo externo'+side,muscle,abdominalMuscle('oblique',d));
    add('rectus_sheath'+suffix,'Bainha do reto'+side,muscle,abdominalMuscle('sheath',d));
    for(let j=0;j<4;j++)add('rectus_abdominis_'+j+(d<0?'':suffix),'Reto abdominal'+side,
      muscle,abdominalMuscle('rectus',d,j));
    link(
      'latissimus_dorsi',
      'Latíssimo do dorso',
      [arm - 10, 1360, -40],
      [65, 973, -76],
      66,
      muscle,
      0.42,
    );
    link(
      'brachioradialis',
      'Braquiorradial',
      [elbow + 21, 1160, 7],
      [wrist + 11, 875, 24],
      19,
      muscle,
    );
    link(
      'sartorius',
      'Sartório',
      [hips + 36, 948, 49],
      [56, 496, 43],
      12,
      muscle,
    );
    if (d < 0) {
      form(
        'pectoralis_major' + suffix,
        'Peitoral maior' + side,
        muscle,
        pt(89, 1357, 84),
        [84, 74, 25],
        0xb74337,
        -d * 0.14,
      );
      for (let j = 0; j < 7; j++)
        link(
          'pectoralis_major_' + j,
          'Peitoral maior',
          [10, 1422 - j * 23, 100],
          [arm + 3, 1372 - j * 4, 34],
          16,
          muscle,
          1.36,
        );
    }
    form(
      'kidney' + suffix,
      'Rim' + side,
      'urinary',
      pt(62, 1136 + 11 * d, -44),
      [32, 55, 29],
      undefined,
      -d * 0.2,
      'kidney',
    );
    const hilum: Point = pt(42, 1132, -30);
    form(
      'renal_pelvis' + suffix,
      'Pelve renal' + side,
      'urinary',
      hilum,
      [10, 14, 8],
      0xedb673,
    );
    for (const j of [-1, 0, 1]) {
      const calyx = pt(60, 1136 + j * 22, -33);
      tract(
        'major_calyx_' + (j + 1) + suffix,
        'Cálice renal maior' + side,
        'urinary',
        [hilum, pt(52, 1135 + j * 11, -31), calyx],
        3.8,
        0xe6ba77,
      );
      for (const k of [-1, 1])
        tract(
          'minor_calyx_' + (j + 1) + '_' + (k + 1) + suffix,
          'Cálice renal menor' + side,
          'urinary',
          [
            calyx,
            pt(67, 1135 + j * 26, -33 + k * 6),
            pt(73, 1135 + j * 29, -33 + k * 11),
          ],
          2.4,
          0xffdb9b,
        );
    }
    tract(
      'ureter' + suffix,
      'Ureter' + side,
      'urinary',
      [pt(42, 1132, -30), pt(48, 1020, -40), pt(25, 902, 21)],
      3,
    );
    form(
      'superior_lobe_of_' + word + '_lung',
      'Lobo superior do pulmão' + side,
      air,
      pt(86, 1345, -4),
      [52, 88, 72],
      undefined,
      0,
      'lung',
    );
    form(
      'inferior_lobe_of_' + word + '_lung',
      'Lobo inferior do pulmão' + side,
      air,
      pt(91, 1264, -22),
      [54, 59, 65],
      0xba6c65,
      0,
      'lung',
    );
    tract(
      word + '_main_bronchus',
      'Brônquio principal' + side,
      air,
      [[0, 1364, -10], pt(47, 1337, -14), pt(85, 1310, -18)],
      8,
      0xe4c4a7,
    );
    // Hilar branches originate on the same centreline as the principal bronchus.
    const branch = (
      id: string,
      label: string,
      start: Point,
      end: Point,
      rad: number,
    ) => {
      const midway: Point = [
        (start[0] + end[0]) * 0.5 + 4,
        (start[1] + end[1]) * 0.5,
        (start[2] + end[2]) * 0.5,
      ];
      tract(
        id + suffix,
        label + side,
        air,
        [pt(...start), pt(...midway), pt(...end)],
        rad,
        0xe9cfab,
      );
    };
    const upper: Point = [77, 1365, -9],
      lower: Point = [91, 1270, -25];
    branch(
      'superior_lobar_bronchus',
      'Brônquio lobar superior',
      [47, 1337, -14],
      upper,
      5.6,
    );
    branch(
      'inferior_lobar_bronchus',
      'Brônquio lobar inferior',
      [85, 1310, -18],
      lower,
      5.1,
    );
    function branches(prefix: string, start: Point, tips: Point[]) {
      tips.forEach((end, j) => {
        branch(prefix + '_' + j, 'Ramo segmentar', start, end, 3.2);
        for (const sign of [-1, 1]) {
          const tip: Point = [
            end[0] + sign * 7,
            end[1] + (end[1] - start[1]) * 0.22,
            end[2] + sign * 6,
          ];
          branch(
            prefix + '_' + j + '_' + (sign + 1),
            'Ramo subsegmentar',
            end,
            tip,
            1.6,
          );
        }
      });
    }
    branches('upper_branch', upper, [
      [81, 1403, -8],
      [96, 1387, -38],
      [96, 1366, 32],
    ]);
    branches('lower_branch', lower, [
      [99, 1300, -56],
      [72, 1231, -31],
      [118, 1239, -26],
      [93, 1235, 5],
    ]);
    const middle: Point = [86, 1300, 14];
    branch(
      d < 0 ? 'middle_lobar_bronchus' : 'lingular_bronchus',
      d < 0 ? 'Brônquio lobar médio' : 'Brônquio lingular',
      d < 0 ? [85, 1310, -18] : upper,
      middle,
      4,
    );
    branches('anterior_branch', middle, [
      [103, 1280, 42],
      [70, 1283, 44],
    ]);
    for (const venous of [true, false]) {
      const co = venous ? vein : 0xd8242a,
        o = venous ? -9 : 4,
        kind = venous ? 'vein' : 'artery';
      const path = (id: string, label: string, ps: Point[], r: number) =>
        tract(
          id + '_' + kind + suffix,
          (venous ? 'Veia ' : 'Artéria ') + label + side,
          blood,
          ps.map(([x, y, z]) => pt(x + o, y, z)),
          r,
          co,
        );
      path(
        'carotid',
        venous ? 'jugular' : 'carótida',
        [
          [11, 1390, 32],
          [31, 1468, 23],
          [33, 1545, 23],
          [18, 1620, 18],
        ],
        5,
      );
      path(
        'brachial',
        'braquial',
        [
          [21, 1410, 35],
          [150, 1414, 31],
          [arm - 23, 1335, 32],
          [elbow - 20, 1100, 28],
          ...(venous ? [[wrist, 838, 47] as Point] : []),
        ],
        4,
      );
      path(
        'femoral',
        'femoral',
        [
          [80, 913, 46],
          [72, 853, 55],

          [61, 747, 69],
          [58, 554, 47],
          [67, 442, 21],
          [89, 87, 25],
        ],
        5.1,
      );
      tract(
        word + '_renal_' + kind,
        (venous ? 'Veia' : 'Artéria') + ' renal' + side,
        blood,
        [[venous ? -15 : 9, 1140, -18], pt(38, 1137, -22), pt(57, 1142, -32)],
        5,
        co,
      );
    }
    tract(
      'sciatic_nerve' + suffix,
      'Nervo isquiático' + side,
      nerve,
      [pt(25, 997, -62), pt(78, 874, -59), pt(88, 472, -51), pt(95, 101, -30)],
      4,
      cord,
    );
    // Cranial vault open anteriorly to show the folded hemispheres.
    form(
      'middle_frontal_gyrus' + suffix,
      'Giro frontal médio' + side,
      nerve,
      pt(57, 1661, 39),
      [21, 32, 29],
      0xdb927b,
      0,
      'brain',
    );
    form(
      'superior_frontal_gyrus' + suffix,
      'Giro frontal superior' + side,
      nerve,
      pt(18, 1692, 31),
      [18, 27, 48],
      0xe2a08a,
      0,
      'brain',
    );
    form(
      'supramarginal_gyrus' + suffix,
      'Giro supramarginal' + side,
      nerve,
      pt(59, 1658, -32),
      [21, 26, 17],
      0xd58e77,
      0,
      'brain',
    );
    form(
      'frontal_lobe' + suffix,
      'Lobo frontal' + side,
      nerve,
      pt(33, 1661, 39),
      [42, 57, 52],
      0xe2a08a,
      0,
      'brain',
    );
    const folds: [string, string, number, number, number, number, number][] = [
      ['precentral_gyrus', 'Giro pré-central', 56, 1673, 9, 46, 15],
      ['postcentral_gyrus', 'Giro pós-central', 56, 1670, -11, 46, 15],
      [
        'superior_parietal_lobule',
        'Lóbulo parietal superior',
        39,
        1686,
        -34,
        37,
        31,
      ],
      ['angular_gyrus', 'Giro angular', 56, 1651, -48, 24, 23],
      [
        'superior_occipital_gyri',
        'Giros occipitais superiores',
        37,
        1653,
        -70,
        39,
        29,
      ],
      ['middle_temporal_gyrus', 'Giro temporal médio', 60, 1623, 0, 21, 61],
    ];
    for (const [id, label, x, y, z, h, w] of folds)
      form(
        id + suffix,
        label + side,
        nerve,
        pt(x, y, z),
        [x < 42 ? 37 : 23, h, w],
        0xdb907e,
        0,
        'brain',
      );
    form(
      'caudate_nucleus' + suffix,
      'Núcleo caudado' + side,
      nerve,
      pt(19, 1658, 10),
      [8, 10, 24],
    );
    form(
      'putamen' + suffix,
      'Putâmen' + side,
      nerve,
      pt(33, 1642, 8),
      [8, 14, 21],
    );
    form(
      'thalamus' + suffix,
      'Tálamo' + side,
      nerve,
      pt(14, 1640, -6),
      [13, 14, 25],
      0x995f80,
    );
    form(
      'cerebellum' + suffix,
      'Cerebelo' + side,
      nerve,
      pt(24, 1601, -58),
      [34, 24, 33],
      0xb57575,
      0,
      'gut',
    );
    form(
      'temporalis' + suffix,
      'Temporal' + side,
      muscle,
      pt(66, 1614, 15),
      [12, 46, 38],
      0x993e33,
    );
    form(
      'masseter' + suffix,
      'Masseter' + side,
      muscle,
      pt(51, 1550, 41),
      [12, 34, 21],
    );
    tract(
      'orbital_rim' + suffix,
      'Margem orbitária' + side,
      bone,
      [
        pt(10, 1595, 81),
        pt(20, 1615, 82),
        pt(42, 1617, 76),
        pt(55, 1601, 67),
        pt(47, 1584, 70),
        pt(24, 1582, 79),
        pt(12, 1590, 81),
      ],
      5,
    );
    form(
      'eye' + suffix,
      'Bulbo ocular' + side,
      bone,
      pt(33, 1599, 75),
      [12, 12, 12],
      0xc4b4a4,
    );
    form(
      'iris' + suffix,
      'Íris' + side,
      muscle,
      pt(33, 1599, 86),
      [6, 6, 2],
      0x38636b,
    );
    form(
      'pupil' + suffix,
      'Pupila' + side,
      muscle,
      pt(33, 1599, 88),
      [3, 3, 1],
      0x112737,
    );
    form(
      'zygomatic' + suffix,
      'Osso zigomático' + side,
      bone,
      pt(50, 1579, 60),
      [17, 22, 23],
    );
    tract(
      'mandible' + suffix,
      'Mandíbula',
      bone,
      [pt(58, 1580, 27), pt(47, 1527, 31), pt(20, 1514, 68), pt(0, 1513, 71)],
      10,
    );
    form(
      'maxilla' + suffix,
      'Maxila' + side,
      bone,
      pt(19, 1564, 67),
      [23, 19, 18],
    );
    for (let j = 0; j < 6; j++)
      for (let k = 0; k < 2; k++)
        form(
          'tooth_' + j + '_' + k + suffix,
          'Dente',
          bone,
          pt(4 + j * 7, 1535 + k * 10, 81 - j * j * 0.82),
          [4.1, 6, 5],
          0xfff4dc,
        );
    if (female) {
      form(
        'ovary' + suffix,
        'Ovário' + side,
        'reproductive',
        pt(55, 931, 2),
        [13, 19, 10],
      );
      tract(
        'ampulla_of_uterine_tube' + suffix,
        'Tuba uterina' + side,
        'reproductive',
        [pt(13, 940, 7), pt(43, 954, 7), pt(63, 936, 2)],
        4,
      );
    }
  }
  for (let j = 0; j < 24; j++) {
    const t = j / 23;
    form(
      'vertebra_' + j,
      'Vértebra ' + (j + 1),
      bone,
      [0, 1560 - 23 * j, -65 + 14 * Math.cos(10 * t)],
      [14 + t * 13, 11, 15 + t * 8],
    );
  }
  tract(
    'spinal_cord',
    'Medula espinal',
    nerve,
    [
      [0, 1595, -32],
      [0, 1460, -69],
      [0, 1250, -96],
      [0, 1110, -73],
    ],
    7,
    cord,
  );
  form('sternum', 'Esterno', bone, [0, 1347, 86], [15, 92, 9]);
  form(
    'frontal_bone',
    'Osso frontal',
    bone,
    [0, 1617, 28],
    [70, 57, 62],
    0xddbb93,
    0,
    'skull',
  );
  form('occipital_bone', 'Osso occipital', bone, [0, 1622, -45], [71, 68, 58]);
  form('nasal_bone', 'Osso nasal', bone, [0, 1590, 86], [10, 26, 10]);
  for (const d of [-1, 1])
    form(
      'thyroid_lobe_' + d,
      'Lobo tireoidiano',
      'endocrine',
      [d * 17, 1478, 38],
      [11, 25, 10],
      undefined,
      -d * 0.22,
    );
  form('thyroid_gland', 'Tireoide', 'endocrine', [0, 1475, 42], [24, 17, 10]);
  tract(
    'trachea',
    'Traqueia',
    air,
    [
      [0, 1535, 24],
      [0, 1433, 20],
      [0, 1364, -10],
    ],
    12,
    0xe3c7b8,
  );
  for (let i = 0; i < 14; i++)
    form(
      'tracheal_ring_' + i,
      'Anel traqueal',
      air,
      [0, 1516 - i * 10, 24 - i * 1.87],
      [13, 3, 13],
      0xebdbc8,
    );
  form(
    'middle_lobe_of_right_lung',
    'Lobo médio direito',
    air,
    [-86, 1282, 44],
    [45, 31, 24],
  );
  form(
    'left_ventricle',
    'Ventrículo esquerdo',
    blood,
    [34, 1276, 47],
    [37, 52, 35],
    0xa82427,
    0.57,
    'heart',
  );
  form(
    'right_ventricle',
    'Ventrículo direito',
    blood,
    [-2, 1287, 56],
    [32, 42, 31],
    0xb73932,
    0.56,
    'heart',
  );
  form(
    'right_atrium',
    'Átrio direito',
    blood,
    [-34, 1321, 31],
    [25, 33, 29],
    0xad4541,
  );
  form(
    'left_atrium',
    'Átrio esquerdo',
    blood,
    [18, 1328, 2],
    [29, 26, 28],
    0xad4541,
  );
  tract(
    'ascending_aorta',
    'Aorta ascendente',
    blood,
    [
      [14, 1311, 43],
      [-7, 1370, 41],
      [13, 1393, 16],
      [21, 1373, -24],
      [16, 1225, -32],
    ],
    14,
  );
  tract(
    'abdominal_aorta',
    'Aorta abdominal',
    blood,
    [
      [16, 1225, -32],
      [10, 1142, -20],
      [8, 1054, 4],
    ],
    10,
  );
  tract(
    'superior_vena_cava',
    'Veia cava superior',
    blood,
    [
      [-27, 1415, 27],
      [-31, 1360, 32],
      [-32, 1334, 31],
    ],
    11,
    vein,
  );
  tract(
    'inferior_vena_cava',
    'Veia cava inferior',
    blood,
    [
      [-8, 1054, 4],
      [-15, 1160, -27],
      [-31, 1309, 21],
    ],
    12,
    vein,
  );
  tract(
    'anterior_interventricular_artery',
    'Interventricular anterior',
    blood,
    [
      [5, 1342, 56],
      [12, 1311, 86],
      [32, 1271, 89],
      [52, 1246, 64],
    ],
    2.8,
    0xf24226,
  );
  const [whole, ...pieces] = hepaticVolumes();
  add('liver', 'Fígado', gut, whole, 0x8a352a);
  pieces.forEach((g, index) => {
    const [number, region, color] = liverSegments[index];
    const m = add(
      'couinaud_' + (index + 1),
      number + ' · ' + region,
      gut,
      g,
      color,
    );
    m.userData.territory = index + 1;
  });
  for (const [key, name] of [
    ['greater', 'Omento maior'],
    ['gastrocolic', 'Ligamento gastrocólico'],
    ['lesser', 'Omento menor'],
    ['mesentery', 'Mesentério'],
    ['falciform', 'Ligamento falciforme'],
  ] as const) {
    add(
      'fold_' + key,
      name,
      gut,
      peritonealFold(key),
      key === 'greater' ? 0xe8af59 : 0xf2c989,
    );
  }

  form(
    'gallbladder',
    'Vesícula biliar',
    gut,
    [-47, 1147, 70],
    [14, 32, 13],
    0x83943e,
    -0.54,
  );
  const bile = 0x99ab47;
  tract(
    'right_hepatic_duct',
    'Ducto hepático direito',
    gut,
    [
      [-82, 1194, 38],
      [-45, 1180, 36],
      [-21, 1170, 34],
    ],
    2.9,
    bile,
  );
  tract(
    'left_hepatic_duct',
    'Ducto hepático esquerdo',
    gut,
    [
      [23, 1182, 32],
      [0, 1179, 33],
      [-21, 1170, 34],
    ],
    2.9,
    bile,
  );
  tract(
    'common_hepatic_duct',
    'Ducto hepático comum',
    gut,
    [
      [-21, 1170, 34],
      [-22, 1157, 35],
      [-21, 1143, 32],
    ],
    3.1,
    bile,
  );
  tract(
    'cystic_duct',
    'Ducto cístico',
    gut,
    [
      [-33, 1171, 70],
      [-31, 1176, 58],
      [-29, 1164, 45],
      [-21, 1143, 32],
    ],
    2.2,
    0xc6be5b,
  );
  tract(
    'common_bile_duct',
    'Ducto colédoco',
    gut,
    [
      [-21, 1143, 32],
      [-17, 1126, 16],
      [-16, 1109, 1],
      [-23, 1097, 6],
    ],
    3.3,
    bile,
  );
  tract(
    'pancreatic_duct',
    'Ducto pancreático principal',
    gut,
    [
      [93, 1127, -7],
      [33, 1118, -4],
      [-7, 1114, 1],
      [-23, 1097, 6],
    ],
    1.8,
    0xe7d299,
  );
  tract(
    'hepatic_artery_proper',
    'Artéria hepática própria',
    blood,
    [
      [6, 1138, 24],
      [-10, 1147, 38],
      [-13, 1174, 40],
    ],
    2.7,
  );
  tract(
    'right_hepatic_artery',
    'Artéria hepática direita',
    blood,
    [
      [-13, 1174, 40],
      [-31, 1171, 29],
      [-58, 1182, 26],
    ],
    2.2,
  );
  tract(
    'cystic_artery',
    'Artéria cística',
    blood,
    [
      [-31, 1171, 29],
      [-38, 1162, 48],
      [-42, 1166, 68],
      [-58, 1139, 80],
    ],
    1.25,
  );
  add('stomach', 'Estômago', gut, foregut('stomach'), 0xdb806c);
  form('spleen', 'Baço', gut, [111, 1171, -24], [24, 50, 35], 0x863952, -.24, 'spleen');
  add('pancreas', 'Pâncreas', gut, foregut('pancreas'), 0xe9ac69);
  tract(
    'duodenum',
    'Duodeno',
    gut,
    [
      [33, 1114, 22],
      [-23, 1116, 9],
      [-29, 1085, 4],
      [11, 1078, 15],
    ],
    13,
    0xe29c68,
  );
  tract(
    'esophagus',
    'Esôfago',
    gut,
    [
      [0, 1460, -13],
      [5, 1330, -13],
      [10, 1250, -4],
      [40, 1191, 16],
      [54, 1190, 23],
    ],
    10,
    0xd88d73,
  );
  tract(
    'pylorus',
    'Piloro',
    gut,
    [
      [51, 1120, 28],
      [41, 1116, 25],
      [33, 1114, 22],
    ],
    12,
    0xe49573,
  );
  // An original abdominal loop arrangement, not a segmented exam.
  // The proximal loops sweep left/up, then the distal loops descend into
  // the pelvis and return to the right ileocaecal junction.
  const jejunum:Point[]=[
    [11,1078,15],[28,1090,38],[62,1081,45],[71,1064,50],[60,1049,53],
    [38,1052,57],[33,1064,65],[12,1073,69],[-12,1075,64],[-30,1064,49],
    [-21,1048,43],[4,1048,39],[34,1039,36],[54,1027,45],[47,1013,55],
    [23,1013,60],[14,1023,65],[-13,1032,68],
  ];
  const ileum:Point[]=[
    [-13,1032,68],[-41,1032,57],[-61,1018,45],[-53,1006,43],
    [-27,1002,45],[-10,989,50],[19,986,57],[45,990,59],[50,978,60],
    [26,970,65],[0,975,67],[-26,981,70],[-48,981,67],[-68,974,63],
    [-92,974,52],
  ];
  tract('jejunum', 'Jejuno', gut, jejunum, 9.7, 0xedaa83);
  tract('ileum', 'Íleo', gut, ileum, 8.8, 0xd58c69);
  form('cecum', 'Ceco', gut, [-96, 969, 52], [20, 26, 19], 0xbc644f);
  tract(
    'appendix',
    'Apêndice vermiforme',
    gut,
    [
      [-91, 956, 47],
      [-83, 944, 45],
      [-66, 946, 31],
      [-70, 963, 21],
    ],
    4,
    0xbb624d,
  );
  // One centreline and transported frame. Split at common rings for independent dissection.
  const gutPath: Point[] = [
    [-96, 969, 52],
    [-104, 1044, 48],
    [-103, 1094, 61],
    [-87, 1108, 74],
    [-42, 1101, 87],
    [18, 1096, 88],
    [76, 1119, 70],
    [99, 1128, 55],
    [103, 1089, 49],
    [105, 978, 44],
    [73, 950, 42],
    [32, 969, 33],
    [-7, 953, 6],
    [0, 936, -19],
  ];
  const curve = new T.CatmullRomCurve3(gutPath.map(v));
  const count = 416,
    radial = 24;
  const tube = new T.TubeGeometry(curve, count, 1, radial, false);
  const rings = tube.attributes.position,
    center = new T.Vector3(),
    pos = new T.Vector3();
  for (let j = 0; j <= count; j++) {
    const t = j / count;
    curve.getPointAt(t, center);
    for (let k = 0; k <= radial; k++) {
      const index = j * (radial + 1) + k,
        phi = (k * 2 * Math.PI) / radial;
      // Broad haustra separated by shallow staggered clefts. The three
      // narrow longitudinal ridges are subtle, not separate round swellings.
      const lobe=28*t+.21*Math.sin(t*29)+.12*Math.cos(3*phi+.8*t);
      const sector=(.5+.5*Math.cos(3*phi+.6*t))**2;
      const fold=(.5+.5*Math.cos(2*Math.PI*lobe))**4;
      const radius=(19.4-2.8*t)*(1-(.032+.055*sector)*fold+.024*Math.cos(3*phi));
      pos
        .fromBufferAttribute(rings, index)
        .sub(center)
        .multiplyScalar(radius)
        .add(center);
      rings.setXYZ(index, pos.x, pos.y, pos.z);
    }
  }
  tube.computeVertexNormals();
  function colon(id: string, label: string, from: number, to: number) {
    const g = new T.BufferGeometry();
    const offset = from * (radial + 1);
    g.setAttribute(
      'position',
      new T.Float32BufferAttribute(
        rings.array.slice(offset * 3, (to + 1) * (radial + 1) * 3),
        3,
      ),
    );
    g.setAttribute('normal',new T.Float32BufferAttribute(tube.attributes.normal.array.slice(offset*3,(to+1)*(radial+1)*3),3));
    g.userData.sharedNormals=true;
    g.setIndex(
      Array.from(
        tube.index!.array.slice(from * radial * 6, to * radial * 6),
        (n) => n - offset,
      ),
    );
    add(id, label, gut, g, 0xba6250);
  }
  colon('ascending_colon', 'Cólon ascendente', 0, 96);
  colon('transverse_colon', 'Cólon transverso', 96, 216);
  colon('descending_colon', 'Cólon descendente', 216, 305);
  colon('sigmoid_colon', 'Cólon sigmoide', 305, count);
  tube.dispose();
  tract(
    'rectum',
    'Reto',
    gut,
    [
      [0, 936, -19],
      [0, 895, -34],
      [0, 855, -21],
    ],
    15,
    0xa75548,
  );
  const vessel = (id: string, n: string, p: Point[], r: number, v = false) =>
    tract(id, n, blood, p, r, v ? vein : 0xd63934);
  const celiac: Point = [7, 1163, 4],
    confluence: Point = [0, 1125, -18],
    porta: Point = [-22, 1173, 19];
  vessel('celiac_trunk', 'Tronco celíaco', [[12, 1163, -23], celiac], 5);
  vessel(
    'common_hepatic_artery',
    'Artéria hepática comum',
    [celiac, [-7, 1153, 11], [6, 1138, 24]],
    3.3,
  );
  vessel(
    'left_hepatic_artery',
    'Artéria hepática esquerda',
    [
      [-13, 1174, 40],
      [9, 1189, 38],
      [23, 1190, 35],
    ],
    2,
  );
  vessel(
    'gastroduodenal_artery',
    'Artéria gastroduodenal',
    [
      [6, 1138, 24],
      [-14, 1124, 4],
      [-24, 1105, 6],
    ],
    2.4,
  );
  vessel(
    'left_gastric_artery',
    'Artéria gástrica esquerda',
    [celiac, [30, 1198, 5], [50, 1190, 19], [58, 1151, 25]],
    2,
  );
  vessel(
    'splenic_artery',
    'Artéria esplênica',
    [
      celiac,
      [28, 1144, -4],
      [49, 1152, -8],
      [66, 1137, -9],
      [83, 1146, -12],
      [110, 1166, -16],
    ],
    3.4,
  );
  vessel(
    'portal_vein',
    'Veia porta hepática',
    [confluence, [-12, 1149, 1], porta],
    6,
    true,
  );
  vessel(
    'right_portal_branch',
    'Ramo direito da veia porta',
    [porta, [-39, 1181, 19], [-85, 1194, 22]],
    4,
    true,
  );
  vessel(
    'left_portal_branch',
    'Ramo esquerdo da veia porta',
    [porta, [9, 1183, 23], [30, 1197, 18]],
    3.6,
    true,
  );
  portalEnds.forEach((end, j) => {
    const start: Point =
      j === 0 ? porta : j < 4 ? [9, 1183, 23] : [-39, 1181, 19];
    const bend: Point = [
      start[0] * 0.32 + end[0] * 0.68,
      start[1] * 0.65 + end[1] * 0.35,
      start[2] * 0.5 + end[2] * 0.5,
    ];
    vessel(
      'segmental_portal_' + (j + 1),
      'Ramo portal · ' + liverSegments[j][0],
      [start, bend, end],
      2.5,
      true,
    );
  });
  for (const [key, name, origin, bend] of [
    ['right', 'direita', [-104, 1172, 32], [-73, 1205, 17]],
    ['middle', 'média', [-42, 1154, 62], [-32, 1207, 22]],
    ['left', 'esquerda', [35, 1182, 35], [12, 1209, 20]],
  ] as const) {
    tract(
      'hepatic_vein_' + key,
      'Veia hepática ' + name,
      blood,
      [[...origin], [...bend], [-22, 1223, -12]],
      4.1,
      0x846ccf,
    );
  }
  vessel(
    'right_gastroepiploic',
    'Artéria gastro-omental direita',
    [
      [-14, 1124, 4],
      [14, 1111, 31],
      [33, 1096, 57],
      [68, 1092, 57],
    ],
    1.8,
  );
  vessel(
    'left_gastroepiploic',
    'Artéria gastro-omental esquerda',
    [
      [110, 1166, -16],
      [113, 1141, 36],
      [89, 1102, 56],
      [68, 1092, 57],
    ],
    1.7,
  );
  vessel(
    'splenic_vein',
    'Veia esplênica',
    [[113, 1160, -26], [92, 1126, -26], [45, 1121, -25], confluence],
    4.2,
    true,
  );
  vessel(
    'superior_mesenteric_vein',
    'Veia mesentérica superior',
    [[-42, 993, 20], [-14, 1046, 9], [0, 1097, -3], confluence],
    4.8,
    true,
  );
  vessel(
    'inferior_mesenteric_vein',
    'Veia mesentérica inferior',
    [
      [65, 960, 22],
      [75, 1056, 8],
      [45, 1121, -25],
    ],
    3,
    true,
  );
  vessel(
    'superior_mesenteric_artery',
    'Artéria mesentérica superior',
    [
      [11, 1136, -21],
      [11, 1093, 1],
      [-9, 1046, 17],
      [-48, 991, 24],
    ],
    4,
  );
  vessel(
    'inferior_mesenteric_artery',
    'Artéria mesentérica inferior',
    [
      [9, 1083, -15],
      [39, 1046, 0],
      [52, 982, 19],
      [19, 955, 11],
    ],
    3,
  );
  vessel(
    'ileocolic_artery',
    'Artéria ileocólica',
    [
      [-9, 1046, 17],
      [-63, 1021, 28],
      [-95, 972, 44],
    ],
    2.5,
  );
  vessel(
    'middle_colic_artery',
    'Artéria cólica média',
    [
      [11, 1093, 1],
      [2, 1102, 46],
      [14, 1096, 78],
    ],
    2.4,
  );
  vessel(
    'left_colic_artery',
    'Artéria cólica esquerda',
    [
      [39, 1046, 0],
      [81, 1069, 18],
      [99, 1119, 41],
    ],
    2.3,
  );
  for (const j of [0, 1, 2, 3]) {
    const y = 1088 - j * 14;
    vessel(
      'intestinal_branch_' + j,
      j < 2 ? 'Ramo jejunal' : 'Ramo ileal',
      [
        [7 - j * 5, y, 7 + j * 3],
        [20 + j * 2, y - 10, 19],
        [51 - j * 4, y - 18, 31],
      ],
      1.7,
    );
  }
  for (const d of [-1, 1]) {
    const suffix = d < 0 ? '_r' : '_l',
      side = d < 0 ? ' · D' : ' · E';
    vessel(
      'common_iliac_artery' + suffix,
      'Artéria ilíaca comum' + side,
      [
        [8, 1054, 4],
        [d * 31, 1017, 0],
        [d * 46, 984, -12],
      ],
      5,
    );
    vessel(
      'common_iliac_vein' + suffix,
      'Veia ilíaca comum' + side,
      [
        [-8, 1054, 4],
        [d * 30, 1010, -12],
        [d * 41, 982, -18],
      ],
      6,
      true,
    );
    vessel(
      'external_iliac_vein' + suffix,
      'Veia ilíaca externa' + side,
      [
        [d * 41, 982, -18],
        [d * 56, 965, 15],
        [d * 71, 913, 46],
      ],
      5,
      true,
    );
    vessel(
      'internal_iliac_artery' + suffix,
      'Artéria ilíaca interna' + side,
      [
        [d * 46, 984, -12],
        [d * 42, 943, -19],
        [d * 27, 909, -10],
      ],
      3.6,
    );
    vessel(
      'external_iliac_artery' + suffix,
      'Artéria ilíaca externa' + side,
      [
        [d * 46, 984, -12],
        [d * 60, 965, 18],
        [d * 84, 913, 46],
      ],
      4.8,
    );
  }
  form('bladder', 'Bexiga', 'urinary', [0, 894, 43], [37, 37, 25], 0xe6ae84);
  if (female)
    form(
      'body_of_uterus',
      'Corpo do útero',
      'reproductive',
      [0, 917, 5],
      [30, 39, 20],
    );
  else form('prostate', 'Próstata', 'reproductive', [0, 852, 29], [20, 15, 17]);
  return body;
}
