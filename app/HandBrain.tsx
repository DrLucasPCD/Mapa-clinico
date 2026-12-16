import { orientAtlas } from './atlas-winding';
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useEffect, useRef, useState } from 'react';
import { loadDetailedManifest, loadDetailedModel } from './detailed-models';
import { brainRegions } from './brain-function';

type State = { right: boolean; moving: boolean; region: number; leg?: boolean; hemispheres?:readonly ('left'|'right')[] };
export default function HandBrain(props: State) {
  const host = useRef<HTMLDivElement>(null);
  const [status, note] = useState('Carregando encéfalo 3D…');
  const draw = useRef<(s: State) => void>(() => {});
  const latest = useRef(props);
  useEffect(() => {
    latest.current = {
      right: props.right,
      moving: props.moving,
      region: props.region,
      leg: props.leg,
      hemispheres:props.hemispheres,
    };
    draw.current(latest.current);
  }, [props.right, props.moving, props.region, props.leg,props.hemispheres]);
  useEffect(() => {
    const el = host.current!;
    let dead = false,
      release = () => {};
    async function open() {
      const manifest = await loadDetailedManifest('male');
      if (dead) return;
      const ids = manifest.organs
        .filter((o) => o.path?.includes('Cerebrum'))
        .map((o) => o.organ_id);
      const brain = await loadDetailedModel('male', undefined, ids);
      const meshes = brain.children as T.Mesh<
        T.BufferGeometry,
        T.MeshStandardMaterial
      >[];
      const dispose = () =>
        meshes.forEach((m) => {
          m.geometry.dispose();
          m.material.dispose();
        });
      if (dead) {
        dispose();
        return;
      }
      release = dispose;
      const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
      const canvas = renderer.domElement;
      renderer.setPixelRatio(Math.min(2, devicePixelRatio));
      el.append(canvas);
      const scene = new T.Scene(),
        box = new T.Box3().setFromObject(brain),
        center = box.getCenter(new T.Vector3()),
        size = box.getSize(new T.Vector3());
      brain.position.copy(center).negate();
      const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.001, 5);
      camera.up.set(0, 0, 1);
      camera.position.set(0, 0.55, 0.08);
      const controls = new OrbitControls(camera, canvas);
      controls.enablePan = false;
      controls.enableZoom = false;
      controls.update();
      controls.saveState();
      const light = new T.DirectionalLight(0xffe9de, 2.6);
      light.position.set(0, 3, 1);
      scene.add(brain, new T.HemisphereLight(0xfff8ff, 0xf2d5ce, 2.3), light);
      const render = () => renderer.render(scene, camera);
      const reset = () => controls.reset();
      canvas.ondblclick = reset;
      controls.addEventListener('change', render);
      const resize = new ResizeObserver(() => {
        const w = el.clientWidth,
          h = el.clientHeight;
        if (!w || !h) return;
        const r = Math.max(size.z, (size.x * h) / w) * 0.54;
        camera.top = r;
        camera.bottom = -r;
        camera.left = (-r * w) / h;
        camera.right = (r * w) / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        render();
      });
      resize.observe(el);
      const targets = meshes.filter((m) =>
        /^(precentral|postcentral|middle_frontal)_gyrus_/.test(
          m.userData.sourceId,
        ),
      );
      for (const m of meshes) {
        m.material.color.setHex(0xca9b8c);
        m.material.roughness = 0.73;
        // Contralateral meshes in this atlas include mirrored winding.
        orientAtlas(m.geometry);
      }
      draw.current = ({ right, moving, region,hemispheres }) => {
        const keys = new Map<string,number>();
        for(const side of hemispheres??[right?'left':'right']){
          const motor=side==='left'?brainRegions.leftMotor.mesh:brainRegions.motor.mesh;
          if(!latest.current.leg)keys.set(motor.replace('precentral','middle-frontal'),0);
          keys.set(motor,1);
          keys.set(motor.replace('precentral','postcentral'),2);
        }
        el.dataset.motorHemispheres=moving?(hemispheres??[right?'left':'right']).join(','):'';
        for (const m of targets) {
          const k = keys.get(m.userData.anatomyId)??-1;
          const mat = m.material;
          mat.emissive.setHex(0);
          mat.color.setHex(0xca9b8c);
          if (k < 0 || !moving) continue;
          const ink = new T.Color([0xbcabff, 0x42e6cd, 0xffb76a][k]);
          if (!m.geometry.hasAttribute('color')) {
            const p = m.geometry.attributes.position,
              colors = new Float32Array(3 * p.count);
            const bounds = m.geometry.boundingBox!;
            for (let j = 0; j < p.count; j++) {
              // Broad overlapping teaching zones, relative to cortical width.
              const lateral = Math.abs(p.getX(j) - center.x) / size.x;
              const anterior =
                (p.getZ(j) - bounds.min.z) / (bounds.max.z - bounds.min.z);
              const weight =
                Math.exp(
                  -(
                    (latest.current.leg
                      ? lateral / 0.135
                      : (lateral - 0.245) / 0.117) ** 2
                  ),
                ) *
                (k === 0
                  ? 1 - T.MathUtils.smoothstep(anterior, 0.09, 0.47)
                  : 1);
              new T.Color(0xca9b8c).lerp(ink, weight).toArray(colors, 3 * j);
            }
            m.geometry.setAttribute('color', new T.BufferAttribute(colors, 3));
          }
          mat.color.setHex(0xffffff);
          mat.emissive
            .copy(ink)
            .multiplyScalar(
              latest.current.leg ? 0 : region === k ? 0.27 : 0.035,
            );
        }
        for (const m of targets) {
          const use = moving && keys.has(m.userData.anatomyId);
          if (m.material.vertexColors !== use) {
            m.material.vertexColors = use;
            m.material.needsUpdate = true;
          }
        }
        render();
      };
      release = () => {
        resize.disconnect();
        controls.dispose();
        dispose();
        renderer.dispose();
        canvas.remove();
        draw.current = () => {};
      };
      draw.current(latest.current);
      note('');
    }
    void open().catch(() => {
      if (!dead) note('Encéfalo 3D indisponível. Reabra o laboratório.');
    });
    return () => {
      dead = true;
      release();
    };
  }, []);
  return (
    <div
      className="hand-brain"
      ref={host}
      aria-label="Encéfalo do Atlas 3D"
      title="Vista superior inicial; arraste para girar e clique duas vezes para restaurar."
    >
      <span>{status}</span>
    </div>
  );
}
