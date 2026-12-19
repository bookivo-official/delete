import * as T from "three";

const LENGTH = 15000;
export function region(s) {
  return ["Cedar Pass", "Amber Grove", "Silver Ridge", "Pine Reach"][
    Math.floor((((s % LENGTH) + LENGTH) % LENGTH) / (LENGTH / 4))
  ];
}
const VARIATION = [
  1, 1.025, 0.975, 1.04, 0.99, 1.035, 0.97, 1.015, 1.045, 0.98, 1.02, 0.965,
  1.03, 0.985, 1.04, 0.975, 1.02, 0.99, 1.035, 0.97, 1.025, 0.985, 1.04, 0.98,
];

export function valleyRoute() {
  const curve = new T.CatmullRomCurve3(
    VARIATION.map((radius, i) => {
      const angle = (i * Math.PI * 2) / VARIATION.length;
      return new T.Vector3(
        Math.sin(angle) * 2350 * radius,
        0,
        -Math.cos(angle) * 2040 * radius,
      );
    }),
    true,
    "centripetal",
  );
  curve.arcLengthDivisions = 12000;
  const scale = LENGTH / curve.getLength();
  for (const point of curve.points) point.multiplyScalar(scale);
  curve.updateArcLengths();

  return {
    length: LENGTH,
    curve,
    at: (distance) =>
      curve.getPointAt((((distance % LENGTH) + LENGTH) % LENGTH) / LENGTH),
    tangent: (distance) =>
      curve.getTangentAt((((distance % LENGTH) + LENGTH) % LENGTH) / LENGTH),
  };
}

export function routeRoadGeometry(
  route,
  halfWidth = 6.7,
  step = 8,
  offset = 0,
) {
  const positions = [],
    uvs = [],
    indices = [],
    segments = Math.ceil(route.length / step);
  for (let i = 0; i <= segments; i++) {
    const distance = Math.min(i * step, route.length),
      center = route.at(distance),
      tangent = route.tangent(distance),
      rx = tangent.z * halfWidth,
      rz = -tangent.x * halfWidth;
    center.x += tangent.z * offset;
    center.z -= tangent.x * offset;
    positions.push(
      center.x - rx,
      0.035,
      center.z - rz,
      center.x + rx,
      0.035,
      center.z + rz,
    );
    const u = distance / 12;
    uvs.push(0, u, 1, u);
    if (i < segments) {
      const start = i * 2;
      indices.push(
        start,
        start + 2,
        start + 1,
        start + 1,
        start + 2,
        start + 3,
      );
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
