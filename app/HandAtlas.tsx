import * as T from 'three';
import { useEffect, useRef, useState } from 'react';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { loadDetailedModel } from './detailed-models';
import { atlasLayers, handAtlasCatalog } from './hand-atlas-data';
import { names } from './hand-motion';
type Mesh = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>;
export default function HandAtlas({
  right,
  digit,
  isolated,
}: {
  right: boolean;
  digit: number;
  isolated: boolean;
}) {
  const host = useRef<HTMLDivElement>(null),
    redraw = useRef(() => {}),
    reset = useRef<(view?: string) => void>(() => {});
  const [layer, setLayer] = useState(0),
    [pick, setPick] = useState(''),
    [status, setStatus] = useState('');
  const [loaded, setLoaded] = useState<string[]>([]);
  const useLayer = isolated ? 0 : layer,
    now = useRef({ pick, digit, isolated });
  const visible = handAtlasCatalog(right).filter(
    (o) =>
      loaded.includes(o.id) &&
      o.layer === useLayer &&
      (!isolated || o.digit === digit),
  );
  useEffect(() => {
    now.current = { pick, digit, isolated };
    redraw.current();
  }, [pick, digit, isolated]);
  useEffect(() => {
    if (isolated) reset.current('profile');
    else reset.current();
  }, [digit, isolated]);
  useEffect(() => {
    let dead = false,
      end = () => {};
    const el = host.current!;
    const catalog = handAtlasCatalog(right),
      entries = catalog.filter((o) => o.layer === 0 || o.layer === useLayer),
      lookup = new Map(entries.map((o) => [o.id, o]));
    setLoaded([]);
    setPick('');
    setStatus('Carregando a anatomia…');
    async function open() {
      const model = await loadDetailedModel(
        'male',
        undefined,
        entries.map((o) => o.id),
      );
      const parts = model.children as Mesh[];
      const release = () =>
        parts.forEach((p) => {
          p.geometry.dispose();
          p.material.dispose();
        });
      if (dead) {
        release();
        return;
      }
      end = release;
      const box = new T.Box3();
      for (const p of parts)
        if (lookup.get(p.userData.sourceId)?.layer === 0)
          box.union(p.geometry.boundingBox!);
      model.rotation.z = Math.PI;
      model.position
        .copy(box.getCenter(new T.Vector3()).applyEuler(model.rotation))
        .negate();
      model.updateMatrixWorld(true);
      const wrist = new T.Plane(
        new T.Vector3(0, -1, 0),
        box.max.y + 0.02,
      ).applyMatrix4(model.matrixWorld);
      const renderer = new T.WebGLRenderer({ alpha: true, antialias: true });
      renderer.localClippingEnabled = true;
      renderer.setPixelRatio(Math.min(1.5, devicePixelRatio));
      const canvas = renderer.domElement;
      el.append(canvas);
      const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.001, 5),
        scene = new T.Scene();
      const controls = new OrbitControls(camera, canvas);
      controls.enablePan = false;
      controls.maxZoom = 5;
      const glow = new T.DirectionalLight(0xffe9d8, 2.3);
      glow.position.set(2, 4, 3);
      scene.add(model, glow, new T.HemisphereLight(0xe9faff, 0x73667b, 1.6));
      const render = () => renderer.render(scene, camera);
      reset.current = (view = 'front') => {
        camera.position.set(
          view === 'profile' ? 0.6 : 0,
          0,
          view === 'front' ? 0.6 : view === 'back' ? -0.6 : 0,
        );
        controls.target.set(0, 0, 0);
        if (now.current.isolated) {
          const focus = new T.Box3();
          for (const p of parts)
            if (lookup.get(p.userData.sourceId)?.digit === now.current.digit)
              focus.union(
                p.geometry.boundingBox!.clone().applyMatrix4(p.matrixWorld),
              );
          if (!focus.isEmpty()) {
            focus.getCenter(controls.target);
            camera.position.add(controls.target);
          }
        }
        camera.zoom = now.current.isolated ? 1.55 : 1;
        controls.update();
        camera.updateProjectionMatrix();
        render();
      };
      controls.addEventListener('change', render);
      const observer = new ResizeObserver(() => {
        const w = el.clientWidth,
          h = el.clientHeight;
        if (!w || !h) return;
        const scale =
          Math.max(0.09, box.getSize(new T.Vector3()).y * 0.62) /
          Math.min(1, w / h);
        camera.left = (-scale * w) / h;
        camera.right = (scale * w) / h;
        camera.top = scale;
        camera.bottom = -scale;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h, false);
        render();
      });
      observer.observe(el);
      redraw.current = () => {
        const cur = now.current;
        for (const p of parts) {
          const a = lookup.get(p.userData.sourceId)!;
          p.visible = !cur.isolated || a.digit === cur.digit;
          const color =
            a.layer === 3 && p.userData.anatomySystem === 'nervous'
              ? 0xe8b941
              : [0xf4d5a6, 0x8ad9e6, 0xcf715e, 0xd95462][a.layer];
          p.material.color.setHex(color);
          p.material.emissive.setHex(cur.pick === a.id ? 0x659a47 : 0);
          if (a.layer) p.material.clippingPlanes = [wrist];
        }
        render();
      };
      let down = [0, 0];
      canvas.onpointerdown = (e) => {
        down = [e.clientX, e.clientY];
      };
      canvas.onpointerup = (e) => {
        if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return;
        const b = canvas.getBoundingClientRect(),
          ray = new T.Raycaster();
        ray.setFromCamera(
          new T.Vector2(
            (2 * (e.clientX - b.x)) / b.width - 1,
            1 - (2 * (e.clientY - b.y)) / b.height,
          ),
          camera,
        );
        const hit = ray
          .intersectObjects(parts.filter((p) => p.visible))
          .find(
            (hit) =>
              lookup.get(hit.object.userData.sourceId)?.layer === 0 ||
              wrist.distanceToPoint(hit.point) >= 0,
          );
        if (hit) setPick(hit.object.userData.sourceId);
      };
      end = () => {
        observer.disconnect();
        controls.dispose();
        release();
        renderer.dispose();
        canvas.remove();
        redraw.current = reset.current = () => {};
      };
      setStatus('');
      setLoaded(parts.map((p) => p.userData.sourceId));
      reset.current(now.current.isolated ? 'profile' : 'front');
      redraw.current();
    }
    void open().catch(() => {
      if (!dead) {
        end();
        setStatus(
          'Não foi possível carregar a camada. Escolha outra vista e tente novamente.',
        );
      }
    });
    return () => {
      dead = true;
      end();
    };
  }, [right, useLayer]);
  const item = handAtlasCatalog(right).find((o) => o.id === pick);
  return (
    <section className="hand-atlas-pane" aria-label="Atlas anatômico da mão">
      <p>
        {isolated
          ? 'Isolamento ósseo · ' + names[digit]
          : 'Mão ' +
            (right ? 'direita' : 'esquerda') +
            ' · referência anatômica'}
      </p>
      <div className="hand-tools">
        {atlasLayers.map((s, i) => (
          <button
            key={s}
            onClick={() => setLayer(i)}
            disabled={isolated && i !== 0}
            aria-pressed={i === useLayer}
          >
            {s}
          </button>
        ))}
      </div>
      <div
        className="hand-atlas-canvas"
        ref={host}
        aria-label="Vista 3D interativa"
      />
      {status && <p role="status">{status}</p>}
      <div className="hand-tools">
        <button onClick={() => reset.current()}>Palma</button>
        <button onClick={() => reset.current('back')}>Dorso</button>
        <button onClick={() => reset.current('profile')}>Perfil</button>
      </div>
      <label>
        Destacar estrutura{' '}
        <select
          value={visible.some((o) => o.id === pick) ? pick : ''}
          onChange={(e) => setPick(e.target.value)}
        >
          <option value="">Nenhuma</option>
          {visible.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
      {item && (
        <p aria-live="polite">
          <strong>{item.label}</strong>
        </p>
      )}
      <p>
        Atlas em pose fixa. Para acompanhar o movimento da câmera, volte à Mão
        animada. As estruturas do antebraço aparecem recortadas na altura do
        punho.
      </p>
      <small>
        Z-Anatomy / BodyParts3D (DBCLS).{' '}
        <a href="/models/detailed/NOTICE" target="_blank" rel="noreferrer">
          Atribuição e licenças CC BY-SA
        </a>
        .
      </small>
    </section>
  );
}
