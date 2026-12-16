import { orientAtlas } from './atlas-winding';
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { useEffect, useRef, useState } from 'react';
import { loadDetailedManifest, loadDetailedModel } from './detailed-models';
import { brainRegions } from './brain-function';

type Hemisphere='left'|'right';
export type CortexLevels={motor:Record<Hemisphere,number>;sensory:Record<Hemisphere,number>;face?:Record<Hemisphere,number>};
type State = { levels?:CortexLevels; right: boolean; moving: boolean; region: number; leg?: boolean; hemispheres?:readonly ('left'|'right')[] };
export default function HandBrain(props: State) {
  const host = useRef<HTMLDivElement>(null);
  const [status, note] = useState('Carregando encéfalo 3D…');
  const draw = useRef<(s: State) => void>(() => {});
  const latest = useRef(props);
  useEffect(() => {
    latest.current = props;
    draw.current(props);
  }, [props.right, props.moving, props.region, props.leg,props.hemispheres,props.levels]);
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
      const shaderLevels=new Map<T.MeshStandardMaterial,{hand:{value:number};face:{value:number}}>();
      const sides=['left','right'] as const;
      draw.current = ({ right, moving, region,hemispheres,levels }) => {
        if(levels){
          const pairs=sides.map(side=>{
            const motor=side==='left'?brainRegions.leftMotor.mesh:brainRegions.motor.mesh;
            return {side,motor,sensory:motor.replace('precentral','postcentral')};
          });
          el.dataset.motorHemispheres=sides.filter(s=>levels.motor[s]>.045).join(',');
          el.dataset.sensoryHemispheres=sides.filter(s=>levels.sensory[s]>0).join(',');
          el.dataset.faceHemispheres=sides.filter(s=>(levels.face?.[s]??0)>0).join(',');
          el.dataset.motorLevels=sides.map(s=>levels.motor[s].toFixed(3)).join(',');
          for(const m of targets){
            const id=m.userData.anatomyId;
            const pair=pairs.find(p=>p.motor===id||p.sensory===id);
            if(!pair)continue;
            const motor=id===pair.motor;
            let uniform=shaderLevels.get(m.material);
            if(!uniform){
              uniform={hand:{value:0},face:{value:0}};
              shaderLevels.set(m.material,uniform);
              const intensity=uniform;
              const positions=m.geometry.attributes.position;
              const weights=new Float32Array(2*positions.count);
              for(let i=0;i<positions.count;i++){
                const lateral=Math.abs(positions.getX(i)-center.x)/size.x;
                weights[i*2]=Math.exp(-(((lateral-.245)/.077)**2));
                weights[i*2+1]=Math.exp(-(((lateral-.395)/.072)**2));
              }
              m.geometry.setAttribute('cortexWeight',new T.BufferAttribute(weights,2));
              const ink=new T.Color(motor?0x42e6cd:0xffb76a);
              m.material.onBeforeCompile=(shader)=>{
                shader.uniforms.cortexIntensity=intensity.hand;
                shader.uniforms.faceIntensity=intensity.face;
                shader.uniforms.cortexInk={value:ink};
                shader.vertexShader='attribute vec2 cortexWeight; varying vec2 vCortexWeight;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvCortexWeight=cortexWeight;');
                shader.fragmentShader='uniform float cortexIntensity; uniform float faceIntensity; uniform vec3 cortexInk; varying vec2 vCortexWeight;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb=mix(diffuseColor.rgb,cortexInk,clamp(max(cortexIntensity*vCortexWeight.x,faceIntensity*vCortexWeight.y),0.0,1.0));');
              };
              m.material.needsUpdate=true;
            }
            const strength=motor?levels.motor[pair.side]:levels.sensory[pair.side];
            uniform.hand.value=strength>0?(motor ? .22 + .78 * strength : strength):0;
            uniform.face.value=motor?0:levels.face?.[pair.side]??0;
          }
          render();
          return;
        }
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
