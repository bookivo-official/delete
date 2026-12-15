import assert from "node:assert/strict";
import * as T from "three";
import { track } from "../src/track.js";
import { mountainMesh } from "../src/mountain.js";

for (const id of [2, 6]) {
  const route = track(id);
  for (const q of [0, 3]) {
    const scene = new T.Scene();
    mountainMesh(scene, route, q);
    const geo = scene.children[0].geometry;
    const p = geo.getAttribute("position");
    const count = geo.parameters.widthSegments + 1;
    const dx = p.getX(1) - p.getX(0);
    const dz = p.getZ(count) - p.getZ(0);
    let steepest = 0;
    for (let i = 0; i < p.count; i++) {
      if (i % count !== count - 1)
        steepest = Math.max(steepest, Math.abs(p.getY(i + 1) - p.getY(i)) / dx);
      if (i + count < p.count)
        steepest = Math.max(
          steepest,
          Math.abs(p.getY(i + count) - p.getY(i)) / dz,
        );
    }
    const yAt = (x, z) => {
      const gx = (x - p.getX(0)) / dx,
        gz = (z - p.getZ(0)) / dz;
      const ix = Math.floor(gx),
        iz = Math.floor(gz);
      const fx = gx - ix,
        fz = gz - iz;
      const i = iz * count + ix;
      const a = p.getY(i),
        b = p.getY(i + count),
        d = p.getY(i + 1);
      return fx + fz <= 1
        ? a + fx * (d - a) + fz * (b - a)
        : p.getY(i + count + 1) * (fx + fz - 1) + d * (1 - fz) + b * (1 - fx);
    };
    let clearance = Infinity;
    for (let s = 0; s < route.len; s += 2.5)
      for (const offset of [-7.6, -3, 0, 3, 7.6]) {
        const at = route.world(s, offset, 0);
        const surfaceY = yAt(at.x, at.z);
        assert.ok(Number.isFinite(surfaceY));
        clearance = Math.min(clearance, at.y - surfaceY);
      }
    assert.ok(
      clearance > 3.6,
      `Route ${id} quality ${q}: only ${clearance} m clearance`,
    );
    assert.ok(
      steepest < 2.15,
      `Route ${id} quality ${q}: terrain edge jump ${steepest}`,
    );
    console.log(
      `Route ${id} quality ${q}: road clearance ${clearance.toFixed(2)} m; max terrain edge slope ${steepest.toFixed(2)} m/m`,
    );
  }
}
