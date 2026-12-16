import * as T from 'three';
// After baking a reflection into vertices, winding may oppose the transformed
// normals. Correct only clones with negative area-weighted agreement.
export function orientAtlas(g: T.BufferGeometry) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    idx = g.index;
  if (!p || !n || !idx) return;
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3(),
    normal = new T.Vector3();
  let alignment = 0;
  for (let i = 0; i < idx.count; i += 3) {
    const v = idx.getX(i);
    a.fromBufferAttribute(p, v);
    b.fromBufferAttribute(p, idx.getX(i + 1)).sub(a);
    c.fromBufferAttribute(p, idx.getX(i + 2)).sub(a);
    alignment += b.cross(c).dot(normal.fromBufferAttribute(n, v));
  }
  if (alignment < 0)
    for (let i = 0; i < idx.count; i += 3) {
      const saved = idx.getX(i);
      idx.setX(i, idx.getX(i + 1));
      idx.setX(i + 1, saved);
    }
}
