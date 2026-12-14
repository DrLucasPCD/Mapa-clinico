import * as T from 'three';

// Enlarged, colour-coded flow markers. The rounded rim and two central
// depressions are modelled in 3D so the profile changes with the camera.
export function flowCell(radius: number) {
  const geometry = new T.SphereGeometry(radius, 16, 12);
  const position = geometry.getAttribute('position');
  for (let i = 0; i < position.count; i++) {
    const h = position.getY(i);
    const r2 = Math.max(0, 1 - (h / radius) ** 2);
    position.setY(i, h * (0.15 + r2 * (0.88 - 0.4 * r2)));
  }
  geometry.computeVertexNormals();
  return geometry;
}

export function flowMaterial(color: string) {
  return new T.MeshStandardMaterial({
    color,
    roughness: 0.48,
    emissive: color,
    emissiveIntensity: 0.14,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.94,
  });
}
