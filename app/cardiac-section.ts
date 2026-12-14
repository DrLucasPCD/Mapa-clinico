import * as T from 'three';
import type { CardiacMotion, Valve } from './heart-cycle';
import type { ConductionStage } from './ecg-model';
import {
  showActivation,
  styleSurface,
  surfaceControls,
} from './anatomy-surface';
import { flowCell, flowMaterial } from './flow-cell';

// Oblique teaching section. Coordinates are authored in model millimetres.
// This geometry never enters the atlas registration or physical measuring tools.
type Pair = [number, number];
type XYZ = [number, number, number];
const v = (p: XYZ) => new T.Vector3(...p);
const smooth = T.MathUtils.smoothstep;
const clamp = (x: number) => T.MathUtils.clamp(x, 0, 1);
function patch(
  cols: number,
  rows: number,
  point: (u: number, t: number) => T.Vector3,
) {
  const coords: number[] = [],
    index: number[] = [];
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const k = j * (cols + 1) + i;
      coords.push(...point(i / cols, j / rows).toArray());
      if (j && i)
        index.push(k - cols - 2, k - cols - 1, k, k - cols - 2, k, k - 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
function move(p: T.Vector3, systole: number, atrial: number) {
  const f = smooth(p.y, -66, 6) * (1 - smooth(p.y, 5, 57));
  const lat = -18 + 38 * smooth(p.x + 0.47 * p.y, -13, -7);
  const septal = p.x + 10 + 0.47 * p.y;
  const h = smooth(Math.abs(septal), 0, 25);
  p.x -= (p.x - lat * h) * systole * f * 0.21;
  p.y -= 7 * systole * f;
  p.z *= 1 - 0.18 * systole * f;
  const a = smooth(p.y, 9, 45) * atrial;
  p.x -= a * (p.x - (p.x > 0 ? 27 : -33)) * 0.18;
  p.y -= a * (p.y - 16) * 0.18;
  p.z *= 1 - 0.22 * a;
  return p;
}

export function makeCardiacSection() {
  const group = new T.Group();
  group.name = 'Corte didático · quatro câmaras';
  group.scale.setScalar(17.4);
  const controls = surfaceControls();
  const solid: T.Mesh[] = [];
  const morphs: { mesh: T.Mesh; gate?: Valve }[] = [];

  const add = (
    geometry: T.BufferGeometry,
    name: string,
    color: string,
    id: string,
    open?: T.BufferGeometry,
    gate?: Valve,
  ) => {
    const rest = geometry.getAttribute('position');
    const p = new T.Vector3();
    const targets = [0, 1, ...(open ? [2] : [])].map((which) => {
      const data = new Float32Array(rest.count * 3);
      for (let i = 0; i < rest.count; i++) {
        if (which === 2)
          p.fromBufferAttribute(open!.getAttribute('position'), i);
        else
          move(
            p.fromBufferAttribute(rest, i),
            Number(which === 0),
            Number(which === 1),
          );
        data[3 * i] = (p.x - rest.getX(i)) * 0.001;
        data[3 * i + 1] = (p.y - rest.getY(i)) * 0.001;
        data[3 * i + 2] = (p.z - rest.getZ(i)) * 0.001;
      }
      return new T.BufferAttribute(data, 3);
    });
    open?.dispose();
    geometry.scale(0.001, 0.001, 0.001);
    geometry.computeBoundingBox();
    const mat = new T.MeshStandardMaterial({
      color,
      side: T.DoubleSide,
      roughness: id.includes('leaflet') ? 0.46 : 0.56,
    });
    const mesh = new T.Mesh(geometry, mat);
    mesh.userData = {
      sourceId: id,
      anatomySystem: 'cardiovascular',
      teaching: true,
    };
    mesh.name = name;

    styleSurface(mesh, mat, controls);
    geometry.morphTargetsRelative = true;
    geometry.morphAttributes.position = targets;
    mesh.updateMorphTargets();
    morphs.push({ mesh, gate });
    solid.push(mesh);
    group.add(mesh);
    return mesh;
  };
  const arc = (points: Pair[], z = 0) =>
    new T.CatmullRomCurve3(points.map(([x, y]) => new T.Vector3(x, y, z)));
  const tube = (
    points: XYZ[],
    r: number,
    name: string,
    color: string,
    id: string,
  ) =>
    add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map(v)),
        24,
        r,
        7,
        false,
      ),
      name,
      color,
      id,
    );

  // Each chamber has a concave endocardial surface, a cut edge of varying
  // thickness, a rounded outer shell and a distinct annular opening.
  function chamber(
    id: string,
    name: string,
    inner: Pair[],
    outer: Pair[],
    pole: XYZ,
    shade: string,
  ) {
    const a = arc(inner),
      b = arc(outer),
      back = v(pole);
    const ventricular = id.endsWith('ventricle');
    const surface = (u: number, t: number) => {
      const r = (t * Math.PI) / 2;
      const point = a.getPointAt(u);
      const relief = ventricular ? 0.83 : 0.18;
      const ridges =
        Math.sin(point.x * 0.88 + 5 * t + Math.sin(point.y * 0.52)) *
        Math.sin(point.y * 0.71 + t * 9);
      point.lerp(back, 1 - Math.cos(r));
      point.z = back.z * Math.sin(r) + relief * ridges * Math.sin(r * 2) ** 2;
      return point;
    };
    add(patch(140, 35, surface), name, shade, id);
    add(
      patch(105, 12, (u, t) => {
        const p = a.getPointAt(u).lerp(b.getPointAt(u), t);
        p.z =
          1.4 * Math.sin(t * Math.PI) +
          0.24 * Math.sin(u * 50 + t * 5) * Math.sin(t * Math.PI);
        return p;
      }),
      name,
      ventricular ? '#aa4838' : '#c15644',
      id,
    );
    add(
      patch(82, 22, (u, t) => {
        const p = b.getPointAt(u).lerp(back, 1 - Math.cos((t * Math.PI) / 2));
        p.z = (back.z - 8) * Math.sin((t * Math.PI) / 2);
        return p;
      }),
      name,
      '#812928',
      id,
    );
    // Close the posterior portion of the annulus, leaving the valve in front.
    add(
      patch(32, 24, (u, t) => {
        const p = surface(0, t).lerp(surface(1, t), u);
        const hollow = Math.sin(Math.PI * u) * Math.cos((t * Math.PI) / 2);
        p.z -= hollow * (15 + 3 * t);
        p.y += hollow * (ventricular ? 1 : -1);
        return p;
      }),
      name,
      shade,
      id,
    );
    for (let i = 0; i < (ventricular ? 23 : 8); i++) {
      const start = (i + 0.5) / (ventricular ? 23 : 8);
      const ribbon = patch(5, 18, (u, t) => {
        const s =
          0.16 +
          0.26 * (0.5 + 0.5 * Math.sin(i * 8.2)) +
          t * (0.18 + 0.12 * Math.sin(i * 3.71));
        const w = Math.sin(t * Math.PI);
        const p = surface(
          clamp(start + 0.065 * t * Math.sin(i * 2.13) + (u - 0.5) * 0.016 * w),
          s,
        );
        p.z += Math.sin(u * Math.PI) * w * (ventricular ? 1.2 : 0.35);
        return p;
      });
      add(ribbon, name, ventricular ? '#732922' : '#652326', id);
    }
    tube(
      a.getSpacedPoints(36).map((p) => p.toArray()),
      0.38,
      name,
      '#d07356',
      id,
    );
  }
  chamber(
    'right_ventricle',
    'Ventrículo direito',
    [
      [-50, 4],
      [-48, -15],
      [-37, -31],
      [-20, -44],
      [0, -51],
      [12, -51],
      [0, -34],
      [-13, -16],
      [-21, 10],
    ],
    [
      [-58, 7],
      [-56, -17],
      [-43, -36],
      [-26, -50],
      [-4, -59],
      [23, -64],
      [6, -34],
      [-9, -7],
      [-16, 13],
    ],
    [-23, -18, -28],
    '#551d20',
  );
  chamber(
    'left_ventricle',
    'Ventrículo esquerdo',
    [
      [-11, 16],
      [-7, -3],
      [3, -21],
      [17, -38],
      [26, -46],
      [38, -32],
      [43, -12],
      [40, 7],
      [35, 18],
    ],
    [
      [-19, 15],
      [-15, -6],
      [-5, -27],
      [10, -50],
      [23, -64],
      [46, -46],
      [57, -16],
      [53, 8],
      [41, 21],
    ],
    [18, -10, -33],
    '#4b181c',
  );
  chamber(
    'right_atrium',
    'Átrio direito',
    [
      [-50, 4],
      [-54, 21],
      [-52, 39],
      [-43, 53],
      [-28, 54],
      [-18, 43],
      [-17, 24],
      [-21, 10],
    ],
    [
      [-58, 7],
      [-59, 22],
      [-56, 41],
      [-45, 57],
      [-27, 58],
      [-14, 45],
      [-13, 24],
      [-16, 13],
    ],
    [-36, 29, -23],
    '#5d2021',
  );
  chamber(
    'left_atrium',
    'Átrio esquerdo',
    [
      [7, 19],
      [4, 34],
      [11, 46],
      [27, 49],
      [42, 46],
      [48, 34],
      [44, 24],
      [35, 18],
    ],
    [
      [4, 20],
      [1, 35],
      [9, 49],
      [27, 52],
      [45, 49],
      [51, 35],
      [47, 23],
      [41, 21],
    ],
    [26, 34, -24],
    '#732828',
  );

  add(
    patch(
      44,
      24,
      (u, t) =>
        new T.Vector3(
          -49 + 91 * u,
          -4 + 31 * t,
          -22 - 6 * Math.sin(u * Math.PI) - 5 * Math.cos(t * Math.PI),
        ),
    ),
    'Parede posterior',
    '#491a1b',
    'papillary_muscle',
  );
  function inlet(
    x: number,
    y: number,
    z: number,
    r: number,
    name: string,
    id: string,
  ) {
    add(
      patch(
        36,
        12,
        (u, t) =>
          new T.Vector3(
            x + r * (1 - t) * Math.cos(u * 2 * Math.PI),
            y + r * 0.78 * (1 - t) * Math.sin(u * 2 * Math.PI),
            z - 6 * t,
          ),
      ),
      name,
      '#210e17',
      id,
    );
    const ring = new T.TorusGeometry(r, 0.64, 8, 36);
    ring.scale(1, 0.78, 1);
    ring.translate(x, y, z);
    add(ring, name, '#9d493c', id);
  }
  for (const [x, y, z] of [
    [15, 39, -11],
    [11, 31, -10],
    [36, 40, -11],
    [41, 31, -9],
  ])
    inlet(x, y, z, 3.4, 'Veias pulmonares', 'pulmonary_vein');
  inlet(-36, 45, -10, 7.3, 'Veia cava superior', 'superior_vena_cava');
  inlet(-45, 16, -9, 4.9, 'Veia cava inferior', 'inferior_vena_cava');
  // Aortic root in the long-axis portion of the section.
  add(
    patch(
      48,
      18,
      (u, t) =>
        new T.Vector3(
          -3 - 9 * t + (12 + 2 * Math.sin(t * Math.PI)) * Math.cos(u * Math.PI),
          16 + 43 * t + 3 * Math.cos(u * Math.PI),
          -13 * Math.sin(u * Math.PI) - 1,
        ),
    ),
    'Raiz da aorta',
    '#87382d',
    'ascending_aorta',
  );
  for (const s of [-1, 1])
    tube(
      [
        [-3 + s * 12, 16 + s * 3, -1],
        [-8 + s * 14, 38 + s * 3, -1],
        [-12 + s * 12, 59 + s * 3, -1],
      ],
      0.95,
      'Raiz da aorta',
      '#bb5945',
      'ascending_aorta',
    );

  function valve(gate: Valve, x: number, y: number, r: number, tilt: number) {
    const aortic = gate === 'aortic';
    const name = aortic
      ? 'Valva aórtica'
      : gate === 'mitral'
        ? 'Valva mitral'
        : 'Valva tricúspide';
    for (const side of [-1, 1]) {
      function leaf(u: number, t: number, open: number) {
        const width = 1 - 0.39 * Math.sin(u * Math.PI * 0.57);
        return new T.Vector3(
          x + side * r * (1 - t * (1 - 0.79 * open) * width),
          y +
            side * tilt * (1 - t) +
            (aortic ? 1 : -1) *
              r *
              t *
              (0.5 + 0.52 * open - 0.18 * Math.sin(Math.PI * t)) +
            (aortic ? -1 : 1) * u * 6.4 +
            Math.cos(u * 8) * t * 0.48,
          (aortic ? 5 : 2.5) -
            (aortic ? 5 : 13) * u +
            1.9 * Math.sin(t * Math.PI),
        );
      }
      const leaflet = (open: number) =>
        patch(22, 16, (u, t) => leaf(u, t, open));
      add(leaflet(0), name, '#f5c698', 'leaflet', leaflet(1), gate);
      if (aortic) continue;
      const tip = new T.Vector3(
        x + side * r * 0.73 + (gate === 'mitral' ? 0 : 10),
        y - 24 + side * 1.2,
        -6,
      );
      const bulk = patch(18, 22, (u, t) => {
        const a = u * Math.PI * 2;
        const rad =
          (0.25 + 3.8 * Math.sin(t * Math.PI * 0.72)) *
          (0.93 + 0.08 * Math.cos(a * 4));
        return tip
          .clone()
          .add(
            new T.Vector3(
              (gate === 'mitral' ? side * 4 : 11) * t + rad * Math.cos(a),
              -20 * t,
              -22 * t + rad * Math.sin(a),
            ),
          );
      });
      add(bulk, 'Músculo papilar', '#a63e33', 'papillary_muscle');
      for (let j = 0; j < 8; j++) {
        const chord = (open: number) => {
          const end = leaf((j + 0.5) / 10, 1 - (j % 3) * 0.105, open);
          const mid = tip.clone().lerp(end, 0.48);
          mid.x += side * (0.35 + open * 1.2);
          return new T.TubeGeometry(
            new T.CatmullRomCurve3([tip, mid, end]),
            10,
            0.16,
            5,
            false,
          );
        };
        add(chord(0), 'Cordas tendíneas', '#f3c58c', 'leaflet', chord(1), gate);
      }
    }
  }
  valve('mitral', 21, 18.5, 14, -0.5);
  valve('tricuspid', -35.5, 7, 14.5, 3);
  valve('aortic', -3, 16, 11.5, 3);

  const traces: {
    mesh: T.Mesh;
    step: number;
    curve: T.CatmullRomCurve3;
    head: T.Mesh;
  }[] = [];
  const glowMat = new T.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 st;void main(){st=uv*2.-1.;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
      p.xy+=position.xy*length(modelViewMatrix[0].xyz);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `varying vec2 st;uniform vec3 tint;void main(){float k=dot(st,st);
      if(k>1.)discard;
      gl_FragColor=vec4(tint+vec3(1.)*exp(-k*60.),exp(-k*7.));}`,
    uniforms: { tint: { value: new T.Color('#ff912e') } },
  });
  const blue = glowMat.clone();
  blue.uniforms.tint.value.set('#4bddff');
  const headGeometry = new T.PlaneGeometry(0.015, 0.015);
  function trace(step: number, pts: XYZ[], radius = 0.48) {
    const curve = new T.CatmullRomCurve3(pts.map(v));
    const mesh = add(
      new T.TubeGeometry(curve, 32, radius, 6, false),
      'Condução elétrica',
      '#ffefd2',
      'conduction',
    );
    const material = mesh.material;
    material.transparent = true;
    material.depthWrite = false;
    material.emissive.set(step < 3 ? '#ff9e29' : '#47d3ff');
    material.emissiveIntensity = 1.2;
    const head = new T.Mesh(headGeometry, step < 3 ? glowMat : blue);
    head.renderOrder = 8;
    group.add(head);
    traces.push({ step, mesh, head, curve });
  }
  const sa: XYZ = [-45, 43, 3],
    av: XYZ = [-19, 13, 3],
    his: XYZ = [-12, 0, 4];
  trace(0, [sa, [-44.9, 43, 3]]);
  trace(1, [sa, [-39, 31, 2], [-26, 24, 2], av]);
  trace(1, [sa, [-32, 48, 2], [-8, 44, 3], [13, 35, 2], [35, 29, 1]]);
  trace(2, [av, [-18.9, 13, 3]]);
  trace(3, [av, [-16, 9, 4], his]);
  const ends: XYZ[] = [
    [6, -47, 3],
    [24, -50, 3],
  ];
  trace(4, [his, [-10, -14, 3], [-1, -32, 3], ends[0]]);
  trace(4, [his, [-1, -16, 3], [10, -34, 3], ends[1]]);
  for (let i = 0; i < 2; i++)
    for (let j = 0; j < 5; j++) {
      const x = i ? 1 : -1,
        base = ends[i];
      const dest: XYZ = [i ? 40 - j * 6 : -46 + j * 6, -4 - j * 4, -j * 2];
      trace(
        5,
        [
          base,
          [base[0] + x * (11 - j), -42, 1],
          [dest[0] - x * 3, -28, -j],
          dest,
        ],
        0.24,
      );
    }
  const cells = [-1, 1].map((side) => {
    const dots = new T.InstancedMesh(
      flowCell(0.00145),
      flowMaterial(side < 0 ? '#70c7ff' : '#ff5b35'),
      12,
    );
    dots.frustumCulled = false;
    group.add(dots);
    return dots;
  });
  const jet = Array.from({ length: 16 }, (_, j) => {
    const curve = new T.CatmullRomCurve3(
      Array.from({ length: 19 }, (_, i) => {
        const t = i / 18,
          angle = j * 2.4 + 8 * t;
        return new T.Vector3(
          21 + 3 * t + Math.sin(angle) * t * (1.8 + j * 0.29),
          8 + 34 * t,
          3 - 15 * t + Math.cos(angle) * t * 4,
        ).multiplyScalar(0.001);
      }),
    );
    const mesh = new T.Mesh(
      new T.TubeGeometry(curve, 40, 0.00015, 5, false),
      new T.MeshBasicMaterial({
        color: j % 3 === 0 ? '#ffe29d' : '#f96436',
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
      }),
    );
    mesh.name = 'Jato de regurgitação mitral';
    group.add(mesh);
    return mesh;
  });
  const stamp = new T.Object3D();
  function update(
    motion: CardiacMotion,
    stage: ConductionStage | null,
    flow: boolean,
    regurgitation = false,
  ) {
    const leak = regurgitation && motion.phase === 'Ejeção ventricular';
    jet.forEach((mesh, j) => {
      mesh.visible = leak;
      if (!leak) return;
      const t = motion.ejection;
      mesh.position.y = -0.006 * motion.ventricular;
      const start = Math.floor(40 * clamp(t * 2.1 - 1.15 + j * 0.012));
      const end = Math.ceil(40 * clamp(t * 2.6 - j * 0.011));
      mesh.geometry.setDrawRange(30 * start, 30 * Math.max(0, end - start));
      mesh.material.opacity = 0.48 + 0.23 * Math.sin(25 * t + j);
    });
    showActivation(controls, stage);
    for (const { mesh, gate } of morphs) {
      const weights = mesh.morphTargetInfluences!;
      weights[0] = motion.ventricular;
      weights[1] = motion.atrial;
      if (gate)
        weights[2] = Math.max(
          motion.valves[gate],
          gate === 'mitral' && regurgitation ? 0.12 : 0,
        );
    }
    for (const { mesh, step, head, curve } of traces) {
      mesh.visible =
        !!stage &&
        stage.index >= step &&
        stage.index < 6 &&
        (!stage.ventricularOnly || step >= 3);
      head.visible = mesh.visible && step === stage?.index;
      if (!mesh.visible || !stage) continue;
      (mesh.material as T.Material).opacity = head.visible ? 0.9 : 0.12;
      mesh.geometry.setDrawRange(
        0,
        head.visible ? Math.ceil(stage.progress * 32) * 36 : Infinity,
      );
      if (head.visible)
        head.position
          .copy(
            move(
              curve.getPointAt(stage.progress),
              motion.ventricular,
              motion.atrial,
            ),
          )
          .multiplyScalar(0.001);
    }
    cells.forEach((dots, i) => {
      dots.visible = flow && motion.valves[i ? 'mitral' : 'tricuspid'] > 0.05;
      if (!dots.visible) return;
      for (let j = 0; j < 12; j++) {
        const t = (motion.filling + j / 12) % 1;
        stamp.position.set(
          (i ? 21 : -36) + 4 * Math.sin(j * 2.4) + (i ? 0 : 9 * t),
          (i ? 38 : 32) - 56 * t,
          -6,
        );
        move(stamp.position, motion.ventricular, motion.atrial).multiplyScalar(
          0.001,
        );
        stamp.rotation.set(t * 5, j * 0.8, j * 0.4);
        stamp.updateMatrix();
        dots.setMatrixAt(j, stamp.matrix);
      }
      dots.instanceMatrix.needsUpdate = true;
    });
  }
  return { group, solid, update };
}
