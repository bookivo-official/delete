import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { track } from "../src/track.js";
import { art } from "../src/assets.js";
import { sweep } from "../src/woodland.js";
const bytes = readFileSync("public/art/woodland.glb");
art.woodland = (
  await new GLTFLoader().parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length),
    "",
  )
).scene;
for (const id of [2, 6]) {
  const t = track(id),
    n = Math.ceil(t.len / 1.6);
  for (const [key, width, cols] of [
    ["Pavement", id === 2 ? 7.82 : 6.8, 21],
    ["WBeam", -1, 9],
    ["WBeam", 1, 9],
  ]) {
    const scene = new T.Scene();
    assert.ok(sweep(scene, t, n, key, width, new T.MeshStandardMaterial()));
    const pos = scene.children[0].geometry.attributes.position;
    assert.equal(pos.count, (n + 1) * cols);
    const point = (i) => new T.Vector3().fromBufferAttribute(pos, i);
    for (let j = 0; j < cols; j++)
      assert.ok(point(j).distanceTo(point(n * cols + j)) < 0.0002);
    let max = 0;
    for (let i = 0; i < n; i++) {
      if (key === "Pavement") {
        const s = (t.len * i) / n;
        for (const side of [-1, 1])
          assert.ok(
            point(i * cols + (side > 0 ? cols - 1 : 0)).distanceTo(
              t.world(s, side * width),
            ) < 0.001,
          );
      }
      for (let j = 0; j < cols; j++) {
        const k = i * cols + j;
        max = Math.max(max, point(k).distanceTo(point(k + cols)));
      }
    }
    assert.ok(max < 4);
    console.log(
      id,
      key,
      width,
      pos.count,
      "vertices, closed seam, longest step",
      max,
    );
  }
}
