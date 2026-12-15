import fs from "node:fs";
import path from "node:path";
import * as T from "three";
import { track } from "../src/track.js";
import { mountainMesh } from "../src/mountain.js";

const output = process.argv[2],
  low = process.argv.includes("--low");
if (!output) throw Error("Pass target folder");
fs.mkdirSync(output, { recursive: true });
for (const [id, label] of [
  [2, "alpine"],
  [6, "himalaya"],
]) {
  const route = track(id),
    scene = new T.Scene();
  mountainMesh(scene, route, low ? 0 : 2, low ? 72 : null);
  const g = scene.children[0].geometry;
  const data = {
    position: Array.from(g.attributes.position.array),
    uv: Array.from(g.attributes.uv.array),
    cells: g.parameters.widthSegments,
    road: Array.from({ length: Math.ceil(route.len / 3) }, (_, i) =>
      [-8, 0, 8].map((offset) => {
        const p = route.world(i * 3, offset, 0);
        return [p.x, p.y, p.z];
      }),
    ).flat(),
  };
  fs.writeFileSync(
    path.join(output, label + (low ? "_low" : "") + ".foundation.json"),
    JSON.stringify(data),
  );
}
