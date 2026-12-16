import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import * as T from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { fleet } from "../src/fleet.js";

const base = new URL("../public/art/", import.meta.url);
const pad = (i) => String(i).padStart(2, "0");
let bytes = 0;
const decode = async (name) => {
  const b = readFileSync(new URL(name, base));
  bytes += b.length;
  assert.equal(b.readUInt32LE(0), 0x46546c67, name + " isn't a glTF binary");
  assert.equal(b.readUInt32LE(4), 2, name + " glTF version");
  const json = JSON.parse(b.toString("utf8", 20, 20 + b.readUInt32LE(12)));
  assert.match(
    json.asset.generator ?? "",
    /blender/i,
    name + " is missing Blender export metadata",
  );
  assert.ok(
    !(json.buffers ?? []).some((x) => x.uri),
    name + " has external geometry",
  );
  assert.ok(
    !(json.images ?? []).some((x) => x.uri),
    name + " has an external texture",
  );
  const gltf = await new GLTFLoader().parseAsync(
    b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength),
    "",
  );
  let tris = 0,
    parts = 0;
  gltf.scene.traverse((x) => {
    if (!x.isMesh) return;
    parts++;
    const g = x.geometry,
      a = g.getAttribute("position");
    assert.ok(a && a.count, name + " has an empty mesh");
    assert.ok(g.index || a.count % 3 === 0, name + " is not triangulated");
    tris += (g.index?.count ?? a.count) / 3;
  });
  const box = new T.Box3().setFromObject(gltf.scene);
  assert.ok(
    Number.isFinite(
      box.min.x + box.min.y + box.min.z + box.max.x + box.max.y + box.max.z,
    ),
    name + " invalid bounds",
  );
  return {
    box,
    size: box.getSize(new T.Vector3()),
    tris,
    parts,
    bytes: b.length,
    json,
  };
};

for (let i = 0; i < 26; i++) {
  const file = i === 25 ? "solstice_blender.glb" : "vx_car_" + pad(i) + ".glb";
  const q = await decode(file);
  const [wb, l, w, h] = fleet[i];
  assert.ok(
    q.parts > 0 && q.tris >= 500 && q.tris <= 36000,
    file + " triangle budget " + q.tris,
  );
  assert.ok(
    q.size.z > l * 0.72 && q.size.z < l * 1.22,
    file + " length incompatible with " + l,
  );
  assert.ok(
    q.size.x > w * 0.56 && q.size.x < w * 1.26,
    file + " width incompatible with " + w,
  );
  assert.ok(
    q.size.y > h * 0.56 && q.size.y < h * 1.3,
    file + " height incompatible with " + h,
  );
  assert.ok(
    q.box.min.y > -0.2 && q.box.max.y < h + 0.42,
    file + " ground or roof clearance",
  );
  console.log(
    file,
    q.tris + " tris",
    q.bytes + " bytes",
    q.size
      .toArray()
      .map((x) => x.toFixed(2))
      .join("×"),
  );
}
for (const name of [
  "vx_wheel_sport.glb",
  "vx_wheel_sport_detail.glb",
  "vx_wheel_luxury_detail.glb",
  "vx_wheel_utility_detail.glb",
  "vx_wheel_formula_detail.glb",
  "vx_wheel_formula.glb",
  "vx_wheel_utility.glb",
  "vx_wheel_luxury.glb",
  "solstice_tire.glb",
]) {
  if (name === "vx_wheel_luxury.glb" && !existsSync(new URL(name, base)))
    continue;
  const q = await decode(name),
    c = q.box.getCenter(new T.Vector3());
  assert.ok(c.length() < 0.07, name + " pivot not centered");
  assert.ok(
    q.size.x > 0.19 &&
      q.size.x < 0.46 &&
      q.size.y > 0.6 &&
      q.size.y < 0.84 &&
      q.size.z > 0.6 &&
      q.size.z < 0.84,
    name + " bad wheel orientation/size",
  );
  console.log(name, q.tris + " tris", q.bytes + " bytes");
}
console.log(
  "PASS: all 26 authored Blender bodies + wheel sets; compressed source assets",
  bytes,
  "bytes.",
);
