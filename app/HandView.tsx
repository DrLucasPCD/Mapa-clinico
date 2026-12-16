import { createContinuousSkin } from './hand-skin';
import { preset } from './hand-motion';
import { useEffect, useRef, useState } from 'react';
import * as T from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createHand, palmOrientation, presentationX } from './hand-model';
import {
  joints,
  followWrist,
  type WristMotion,
  type Pose,
  type Point,
} from './hand-motion';

export type Frame = {
  data: Pose;
  world?: Point[];
  image?: Point[];
  anatomicalHand?: number;
};
type Props = {
  frame: Frame;
  liveHands?:readonly Frame[];
  digit: number;
  moves: string[];
  skin: number;
  isolated: boolean;
  hidden: string[];
  labels: boolean;
  follow: boolean;
  mirrored?: boolean;
  translate?: boolean;
  view: number;
  select: (n: number) => void;
};
export default function HandView(props: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const live = useRef(props);
  useEffect(() => {
    live.current = props;
  }, [props]);
  const [failed, fail] = useState(false);
  const [picked, pick] = useState('');
  useEffect(() => {
    const host = ref.current!;
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      queueMicrotask(() => fail(true));
      return;
    }
    const { root, parts, pose, jointGroups } = createHand();
    let second:ReturnType<typeof createHand>|undefined;
    const paletteParts=()=>second?.root.visible?[...parts,...second.parts]:root.visible?parts:[];
    let secondSide:number|undefined, secondWrist:T.Vector3|undefined, primaryWrist:T.Vector3|undefined;
    pose(preset(0));
    parts.push(createContinuousSkin(root, jointGroups));
    const canvas = renderer.domElement;
    renderer.setPixelRatio(Math.min(1.6, window.devicePixelRatio));
    host.appendChild(canvas);
    const camera = new T.PerspectiveCamera(32, 1, 0.1, 2000);
    const controls = new OrbitControls(camera, canvas);
    controls.enablePan = false;
    controls.minDistance = 115;
    controls.maxDistance = 940;
    const scene = new T.Scene();
    const key = new T.DirectionalLight(0xffefe5, 2.15);
    key.position.set(5, 7, 5);
    const rim = new T.DirectionalLight(0xb8daf8, 1.37);
    rim.position.set(-4, 3, -3);
    scene.add(root, new T.HemisphereLight(0xf2f6ff, 0xaa7c75, 1.2), key, rim);
    const lines = Array.from({ length: 6 }, () => {
      const label = document.createElement('span'),
        line = document.createElement('i');
      host.append(label, line);
      return { label, line };
    });
    let dirty = true,
      last: Props | undefined;
    const resize = new ResizeObserver(() => {
      dirty = true;
    });
    resize.observe(host);
    const refresh = () => {
      dirty = true;
    };
    controls.addEventListener('change', refresh);
    let start: T.Vector2;
    let wrist: WristMotion | undefined;
    let liveCenter: T.Vector3 | undefined;
    let mirrored = false,
      facing: T.Quaternion | undefined,
      trackedSide: number | undefined;
    function down(e: PointerEvent) {
      start = new T.Vector2(e.clientX, e.clientY);
    }
    const ray = new T.Raycaster();
    function tap(e: PointerEvent) {
      if (!start || start.distanceTo(new T.Vector2(e.clientX, e.clientY)) > 5)
        return;
      const rect = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new T.Vector2(
          presentationX(
            ((e.clientX - rect.left) * 2) / rect.width - 1,
            mirrored,
          ),
          1 - ((e.clientY - rect.top) * 2) / rect.height,
        ),
        camera,
      );
      const hit = ray.intersectObjects(
        paletteParts().filter((m) => m.visible && m.userData.layer !== 'Pele'),
      )[0];
      pick(hit?.object.userData.label ?? '');
      if (hit && hit.object.userData.digit >= 0)
        live.current.select(hit.object.userData.digit);
    }
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointerup', tap);
    const lost = (e: Event) => {
      e.preventDefault();
      fail(true);
    };
    const restored = () => {
      fail(false);
      refresh();
    };
    canvas.addEventListener('webglcontextlost', lost);
    canvas.addEventListener('webglcontextrestored', restored);
    let width = 0,
      height = 0;
    function draw() {
      const cur = live.current;
      if (!dirty && cur === last) return;
      const { frame, digit, labels, hidden, isolated, view } = cur;
      if (last && (view !== last.view || isolated !== last.isolated)) pick('');
      const follow = cur.follow && !!frame.world;
      const hands=cur.liveHands;
      const primary=hands?.find(h=>h.anatomicalHand===frame.anatomicalHand);
      const other=primary?hands?.find(h=>h!==primary):undefined;
      const dual=!!(primary&&other&&!isolated);
      root.visible=hands===undefined||!!primary;
      if(dual&&!second){second=createHand();second.parts.push(createContinuousSkin(second.root,second.jointGroups));scene.add(second.root)}
      if(second)second.root.visible=dual;
      host.dataset.renderedHands=String((root.visible?1:0)+(dual?1:0));
      const w = host.clientWidth,
        h = host.clientHeight;
      if (!w || !h) return;
      const resized = width !== w || height !== h;
      if (resized) {
        width = w;
        height = h;
        renderer.setSize(w, h, false);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
      }
      const reflect = cur.follow && !!cur.mirrored;
      if (mirrored !== reflect) {
        mirrored = reflect;
        canvas.classList.toggle('hand-mirror', mirrored);
      }
      if (follow) {
        const target = palmOrientation(frame.world!, frame.anatomicalHand ?? 1);
        if (
          target &&
          (!facing || !last?.follow || trackedSide !== frame.anatomicalHand)
        )
          facing = target;
        else if (target && facing && last?.frame.world !== frame.world) {
          const angle = facing.angleTo(target);
          if (angle > Math.PI / 180)
            facing.rotateTowards(target, Math.min(angle * 0.55, Math.PI / 9));
        }
        trackedSide = frame.anatomicalHand;
      } else {
        facing = undefined;
        liveCenter = undefined;
      }
      if (follow && cur.translate && frame.image?.[0]) {
        if (
          !last?.follow ||
          !last?.translate ||
          last?.view !== view ||
          last.frame.anatomicalHand !== frame.anatomicalHand
        )
          wrist = undefined;
        if (!wrist || last?.frame.image !== frame.image)
          wrist = followWrist(frame.image[0], wrist);
        root.position.set(wrist.x * 200, -wrist.y * 170, 0);
      } else {
        wrist = undefined;
        root.position.set(0, 0, 0);
      }
      pose(
        frame.data,
        follow ? frame.world : undefined,
        frame.anatomicalHand,
        facing,
        cur.skin < 0.995 || hidden.includes('Pele') || isolated,
      );
      if (!follow) {
        root.scale.x = frame.anatomicalHand ?? 1;
        root.updateMatrixWorld(true);
      }
      if(dual&&second&&other&&primary){
        const place=(hand:Frame, role:number)=>{
          const wrist=hand.image?.[0];
          if(follow&&cur.translate&&wrist)return new T.Vector3((wrist.x-.5)*364,(.55-wrist.y)*320-24,0);
          return new T.Vector3(role*112,0,0);
        };
        const primaryPosition=place(primary,primary.anatomicalHand??1);
        if(!primaryWrist||last?.frame.anatomicalHand!==frame.anatomicalHand)primaryWrist=primaryPosition;
        else primaryWrist.lerp(primaryPosition,.70);
        root.position.copy(primaryWrist);
        const otherPosition=place(other,other.anatomicalHand??-1);
        if(secondSide!==other.anatomicalHand||!secondWrist)secondWrist=otherPosition;
        else secondWrist.lerp(otherPosition,.55);
        secondSide=other.anatomicalHand;
        second.root.position.copy(secondWrist);
        second.pose(other.data,follow?other.world:undefined,other.anatomicalHand,
          follow&&other.world?(palmOrientation(other.world,other.anatomicalHand??1)??undefined):undefined,
          cur.skin<.995||hidden.includes('Pele'));
        if(!follow)second.root.scale.x=other.anatomicalHand??1;
        scene.updateMatrixWorld(true);
      }else{secondWrist=undefined;secondSide=undefined;primaryWrist=undefined}
      controls.enabled = !follow;
      const group = jointGroups[digit];
      const anchor = isolated
        ? group[1].getWorldPosition(new T.Vector3())
        : new T.Vector3(0, 84, 5);
      const dist =
        (isolated ? 355 : follow ? 510 : 405) / Math.min(1, camera.aspect);
      if(dual){
        const center=new T.Vector3(0,62,0),distance=790/Math.min(1,camera.aspect);
        if(follow){
          camera.position.set(0,62,distance);camera.up.set(0,1,0);camera.lookAt(center);
        }else if(!last||last.follow||last.liveHands?.length!==2||last.view!==view||resized){
          controls.target.copy(center);camera.up.set(0,1,0);camera.position.copy(center).add(new T.Vector3(0,0,distance));controls.update();
        }
      } else if (follow) {
        // Center on the first pose, then keep the camera fixed. Bound
        // subsequent travel only when the model approaches a canvas edge.
        const limits = new T.Box3().expandByPoint(root.position);
        for (const [i, groups] of jointGroups.entries()) {
          for (const g of groups)
            limits.expandByPoint(g.getWorldPosition(new T.Vector3()));
          limits.expandByPoint(
            groups
              .at(-1)!
              .localToWorld(new T.Vector3(0, [25, 21, 22, 21, 18][i], 0)),
          );
        }
        if (
          last?.liveHands?.length===2 || !liveCenter ||
          last?.frame.anatomicalHand !== frame.anatomicalHand ||
          last?.view !== view
        ) {
          liveCenter = limits.getCenter(new T.Vector3()).sub(root.position);
          liveCenter.z = 0;
        }
        const center = isolated ? anchor : liveCenter;
        if (!isolated) {
          const safe =
            (dist - limits.max.z) *
            Math.tan((camera.fov * Math.PI) / 360) *
            0.91;
          const shift = (
            lo: number,
            hi: number,
            target: number,
            extent: number,
          ) =>
            lo < target - extent
              ? target - extent - lo
              : hi > target + extent
                ? target + extent - hi
                : 0;
          root.position.x += shift(
            limits.min.x,
            limits.max.x,
            center.x,
            safe * camera.aspect - 12,
          );
          root.position.y += shift(
            limits.min.y,
            limits.max.y,
            center.y,
            safe - 13,
          );
          root.updateMatrixWorld(true);
        }
        camera.position.copy(center).add(new T.Vector3(0, 0, dist));
        camera.up.set(0, 1, 0);
        camera.lookAt(center);
      } else if (
        !last ||
        last?.view !== view ||
        last.isolated !== isolated ||
        (last.digit !== digit && isolated) ||
        (last.follow && last.frame.world) ||
        resized
      ) {
        controls.target.copy(anchor);
        camera.up.set(0, 1, 0);
        const dir = isolated
          ? new T.Vector3(1, 0.01, 0.06)
          : new T.Vector3(0.16, 0.06, 1);
        if (isolated) camera.up.set(0, 0, -1);
        camera.position.copy(anchor).addScaledVector(dir.normalize(), dist);
        controls.update();
      }
      for (const m of paletteParts()) {
        const { digit: d, layer } = m.userData;
        const solid = cur.skin >= 0.995;
        const skinId = m.userData.id as string;
        const outer = skinId === 'continuous_skin';
        const sectional = skinId === 'palm_skin' || skinId.startsWith('skin_');
        m.visible =
          (!outer || !isolated) &&
          (!sectional || isolated) &&
          (!isolated || digit === d) &&
          !hidden.includes(layer) &&
          (!solid || hidden.includes('Pele') || layer === 'Pele');
        m.material.emissive.setHex(
          cur.moves[d] && layer === 'Tendão'
            ? 0x733e0a
            : d === digit && !isolated && layer !== 'Pele'
              ? 0x411c06
              : 0x000000,
        );
        if (layer === 'Pele') {
          m.material.opacity = cur.skin;
          const alpha = cur.skin < 0.995;
          if (alpha !== m.material.transparent) {
            m.material.transparent = alpha;
            m.material.depthWrite = !alpha;
            m.material.needsUpdate = true;
          }
        }
      }
      renderer.render(scene, camera);
      const ids =
        cur.skin >= 0.995 && !hidden.includes('Pele')
          ? []
          : [
              ...joints(digit).map((title, k) => [
                'joint_' + digit + '_' + (k + 1),
                title,
              ]),
              ['deep_' + digit + '_1', digit ? 'Profundo' : 'Flexor longo'],
              [
                digit ? 'superficial_' + digit + '_1' : 'pulley_0_1',
                digit ? 'Superficial' : 'Polia oblíqua',
              ],
              ['extensor_' + digit + '_2', 'Extensor'],
            ];
      const projected = ids
        .flatMap(([id, title]) => {
          const m = parts.find((p) => p.visible && p.userData.id === id);
          if (!m || !labels || !root.visible) return [];
          if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
          const p = m.geometry
            .boundingBox!.getCenter(new T.Vector3())
            .applyMatrix4(m.matrixWorld)
            .project(camera);
          return Math.abs(p.x) > 1 || Math.abs(p.y) > 1
            ? []
            : [
                {
                  x: ((1 + presentationX(p.x, mirrored)) * w) / 2,
                  y: ((1 - p.y) * h) / 2,
                  title,
                },
              ];
        })
        .sort((a, b) => a.y - b.y);
      lines.forEach(({ line, label }, i) => {
        const item = projected[i];
        line.hidden = label.hidden = !item;
        if (!item) return;
        const right = i % 2 === 1;
        label.textContent = item.title;
        label.style.left = right ? 'auto' : '10px';
        label.style.right = right ? '10px' : 'auto';
        const x = right ? w - label.offsetWidth - 10 : label.offsetWidth + 10,
          y = ((i + 0.65) * h) / (projected.length + 0.3);
        label.style.top = y + 'px';
        line.style.width = Math.hypot(item.x - x, item.y - y) + 'px';
        line.style.transform =
          'translate(' +
          x +
          'px,' +
          y +
          'px) rotate(' +
          Math.atan2(item.y - y, item.x - x) +
          'rad)';
      });
      dirty = false;
      last = cur;
    }
    renderer.setAnimationLoop(draw);
    return () => {
      resize.disconnect();
      controls.dispose();
      renderer.setAnimationLoop(null);
      canvas.removeEventListener('webglcontextlost', lost);
      canvas.removeEventListener('webglcontextrestored', restored);
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointerup', tap);
      for (const m of [...parts,...(second?.parts??[])]) {
        if (m instanceof T.SkinnedMesh) m.skeleton.dispose();
        m.geometry.dispose();
        m.material.dispose();
      }
      renderer.dispose();
      canvas.remove();
      for (const { line, label } of lines) {
        line.remove();
        label.remove();
      }
    };
  }, []);

  return (
    <div className="hand-view" ref={ref}>
      {failed ? (
        <b>3D indisponível. Confira a aceleração gráfica do navegador.</b>
      ) : (
        picked && <b>{picked}</b>
      )}
    </div>
  );
}
