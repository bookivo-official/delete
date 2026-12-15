import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { Vector3 } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { track } from "../src/track.js";

const folder = process.argv[2] || "public/art";
const suffix = process.argv.includes("--low") ? "_low" : "";
for (const [id, name] of [
  [2, "alpine" + suffix],
  [6, "himalaya" + suffix],
]) {
  const output = fs.readFileSync(
    path.join(folder, "vx_mountain_" + name + ".glb"),
  );
  const gltf = await new GLTFLoader().parseAsync(
    output.buffer.slice(output.byteOffset, output.byteOffset + output.length),
    "",
  );
  gltf.scene.updateMatrixWorld(true);
  let mesh;
  gltf.scene.traverse((o) => {
    if (o.isMesh) mesh = o;
  });
  assert.ok(mesh && mesh.userData.vx_route === id);
  const g = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  const p = g.getAttribute("position"),
    n = g.getAttribute("normal"),
    c = g.getAttribute("color"),
    uv = g.getAttribute("uv"),
    side = mesh.userData.vx_grid;
  const index = g.getIndex();
  assert.ok(index && c && n && uv);
  assert.equal(index.count / 3, 2 * (side - 1) ** 2);
  g.computeBoundingBox();
  const { min, max } = g.boundingBox,
    dx = (max.x - min.x) / (side - 1),
    dz = (max.z - min.z) / (side - 1);
  const height = new Float32Array(side * side);
  height.fill(NaN);
  for (let i = 0; i < p.count; i++) {
    const ix = Math.round((p.getX(i) - min.x) / dx),
      iz = Math.round((p.getZ(i) - min.z) / dz);
    const at = iz * side + ix;
    assert.ok(
      Math.abs(p.getX(i) - min.x - ix * dx) < 0.01 &&
        Math.abs(p.getZ(i) - min.z - iz * dz) < 0.01,
    );
    if (Number.isFinite(height[at]))
      assert.ok(Math.abs(height[at] - p.getY(i)) < 0.001);
    height[at] = p.getY(i);
    assert.ok(n.getY(i) > 0);
  }
  assert.ok(height.every(Number.isFinite));
  let maxSlope = 0,
    minY = 1;
  for (let i = 0; i < height.length; i++) {
    if ((i + 1) % side)
      maxSlope = Math.max(maxSlope, Math.abs(height[i + 1] - height[i]) / dx);
    if (i + side < height.length)
      maxSlope = Math.max(
        maxSlope,
        Math.abs(height[i + side] - height[i]) / dz,
      );
  }
  const a = new Vector3(),
    b = new Vector3(),
    d = new Vector3();
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(p, index.getX(i));
    b.fromBufferAttribute(p, index.getX(i + 1)).sub(a);
    d.fromBufferAttribute(p, index.getX(i + 2)).sub(a);
    minY = Math.min(minY, b.cross(d).normalize().y);
  }
  assert.ok(minY > 0.22 && maxSlope < 2.15);
  const clearance = (x, y, z) => {
    const gx = (x - min.x) / dx,
      gz = (z - min.z) / dz;
    const ix = Math.floor(gx),
      iz = Math.floor(gz),
      fx = gx - ix,
      fz = gz - iz,
      i = iz * side + ix;
    const a = height[i],
      b = height[i + side],
      d = height[i + 1],
      e = height[i + side + 1];
    return (
      y -
      (fx + fz <= 1
        ? a + fx * (d - a) + fz * (b - a)
        : e * (fx + fz - 1) + d * (1 - fz) + b * (1 - fx))
    );
  };
  const route = track(id);
  let gap = Infinity;
  for (let s = 0; s < route.len; s += 2.5)
    for (const off of [-8, -6, -3, 0, 3, 6, 8]) {
      const at = route.world(s, off, 0);
      gap = Math.min(gap, clearance(at.x, at.y, at.z));
    }
  assert.ok(gap > 9.5);
  console.log(name, {
    bytes: output.length,
    triangles: index.count / 3,
    minY,
    maxSlope,
    minRoadClearance: gap,
  });
}
