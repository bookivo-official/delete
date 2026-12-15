import assert from "node:assert/strict";
import { track } from "../src/track.js";
import { mountainField } from "../src/mountain.js";
for (const id of [2, 6]) {
  const t = track(id),
    f = mountainField(t);
  let highest = -Infinity,
    clearance = Infinity;
  for (let s = 0; s < t.len; s += 3)
    for (let offset of [-8, -4, 0, 4, 8]) {
      const p = t.world(s, offset);
      const m = f.height(p.x, p.z);
      clearance = Math.min(clearance, p.y - m);
    }
  for (let z = -520; z <= 520; z += 9)
    for (let x = -520; x <= 520; x += 9) {
      const y = f.height(x + f.cx, z + f.cz);
      assert(Number.isFinite(y));
      highest = Math.max(highest, y);
    }
  assert(clearance > 7, `terrain encroaches on route ${id}: ${clearance}`);
  assert(highest > 46, `no foothills visible for route ${id}: ${highest}`);
  console.log(
    `Route ${id}: min clearance ${clearance.toFixed(1)}, peak ${highest.toFixed(1)} world units`,
  );
}
