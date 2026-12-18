import { canopyShade, sunMist } from "./woodland.js";
import { createForest } from "./forest.js";
import { photoCrown, vergeGeometry } from "./valley.js";
import { mountainBlenderMesh, mountainMesh } from "./mountain.js";
import * as T from "three";
import { mesh, box, metal, basic } from "./car.js";
import { art } from "./assets.js";
import { clamp, mix } from "./track.js";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
const noise = new ImprovedNoise();
const random = (n) => {
  let k = Math.sin(n * 78.478) * 31771;
  return k - Math.floor(k);
};
function ridges(x, z) {
  let h = 0,
    amplitude = 0.58;
  for (let i = 0; i < 7; i++) {
    h += amplitude * (1 - Math.abs(noise.noise(x, z, 11.3)));
    x = x * 2.13 + 0.15;
    z = z * 2.09 - 0.61;
    amplitude *= 0.495;
  }
  return h;
}
function horizon(scene, t, q) {
  const desert = t.id === 1,
    coast = t.id === 3;
  const sectors = 120 + q * 42,
    depth = 31 + q * 8;
  let geometry = new T.PlaneGeometry(1, 1, sectors, depth),
    p = geometry.attributes.position,
    uv = geometry.attributes.uv,
    colors = [];
  for (let j = 0; j <= depth; j++)
    for (let i = 0; i <= sectors; i++) {
      let a = (Math.PI * 2 * i) / sectors,
        u = j / depth,
        r = 465 + u * 1330,
        x = r * Math.sin(a),
        z = r * Math.cos(a),
        h = ridges(x / 316, z / 316);
      let y =
        (h - 0.655) * (desert ? 355 : 790) * Math.min(1, u * 3.9) +
        Math.min(1, u * 5) * 96 -
        82;
      if (desert) y = Math.floor(y / 11) * 10 + (y % 11) * 0.44;
      if (coast) y = x > 0 ? y * 0.48 : -45;
      let n = j * (sectors + 1) + i;
      p.setXYZ(n, x + 209, y, z + 158);
      uv.setXY(n, (i / sectors) * 46, y / 74 + u * 9);
    }
  geometry.computeVertexNormals();
  for (let i = 0; i < p.count; i++) {
    let h = p.getY(i),
      s = Math.abs(geometry.attributes.normal.getY(i));
    let c = new T.Color(desert ? 0xb7542c : 0x243f36).lerp(
      new T.Color(desert ? 0xed9551 : 0x615b56),
      clamp((h - 32) / 120 + (0.47 - s), 0, 1),
    );
    if (!desert)
      c.lerp(new T.Color(0xf3f8ff), clamp((h + s * 103 - 227) / 66, 0, 1));
    colors.push(c.r, c.g, c.b);
  }
  geometry.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  let mat = new T.MeshStandardMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    roughness: 1,
    map: art.rock_face_03Diffuse || null,
  });
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
 #ifdef USE_MAP
 vec3 stone=texture2D(map,vMapUv).rgb;
 diffuseColor.rgb *= mix(vec3(.66)+stone*1.74,vec3(1.),smoothstep(.23,.86,vColor.b));
 #endif
 `,
    );
  };
  mesh(scene, geometry, mat);
}
// Compose a branch from several twigs in the Poly Haven foliage atlas.
function branchMap(type) {
  let canvas = document.createElement("canvas");
  canvas.width = canvas.height = 384;
  let c = canvas.getContext("2d"),
    img = art.fir_tree_01?.image;
  c.strokeStyle = "#433931";
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(192, 390);
  c.lineTo(192, 39);
  c.stroke();
  for (let i = 0; i < 28; i++) {
    c.save();
    c.translate(192, 362 - i * 10);
    c.rotate((i % 2 ? 1 : -1) * (0.7 + random(i) * 0.51));
    let len = (155 - i * 3) * (1 + random(i + type) * 0.3);
    if (img) c.drawImage(img, 157, 219, 173, 186, -len * 0.495, -len, len, len);
    else {
      c.fillStyle = "#37522e";
      c.fillRect(-8, -len, 16, len);
    }
    c.restore();
  }
  if (img) c.drawImage(img, 157, 219, 173, 186, 108, 0, 168, 154);
  let map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  return map;
}
// A pair of crossed crown cards per distant tree replaces individual boughs.
// Bake from the same twig atlas to keep the outline and tint consistent.
function distantCrown(branch) {
  const atlas = document.createElement("canvas");
  atlas.width = 256;
  atlas.height = 512;
  const ctx = atlas.getContext("2d");
  for (let i = 0; i < 86; i++) {
    const t = i / 86,
      size = 22 + 92 * (1 - t) * (0.73 + random(i) * 0.35);
    ctx.save();
    ctx.translate(128, 456 - t * 423);
    ctx.rotate((i % 2 ? -1 : 1) * (1.21 + 0.34 * random(i)));
    ctx.drawImage(branch.image, -size * 0.44, -size, size * 0.88, size);
    ctx.restore();
  }
  const map = new T.CanvasTexture(atlas);
  map.colorSpace = T.SRGBColorSpace;
  const geo = new T.BufferGeometry();
  geo.setAttribute(
    "position",
    new T.Float32BufferAttribute(
      [
        -0.25, 0, 0, 0.25, 0, 0, -0.25, 1, 0, 0.25, 1, 0, 0, 0, -0.25, 0, 0,
        0.25, 0, 1, -0.25, 0, 1, 0.25,
      ],
      3,
    ),
  );
  geo.setAttribute(
    "uv",
    new T.Float32BufferAttribute(
      [0, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1],
      2,
    ),
  );
  geo.setIndex([0, 1, 2, 2, 1, 3, 4, 5, 6, 6, 5, 7]);
  return [
    geo,
    new T.MeshBasicMaterial({
      map,
      color: 0x789373,
      alphaTest: 0.24,
      side: T.DoubleSide,
    }),
  ];
}
function branches(kind, detail) {
  const crownBase = [0.12, 0.29, 0.075, 0.19][kind];
  const fullness = [1, 0.82, 1.15, 0.91][kind];
  let verts = [],
    uv = [],
    index = [],
    n = detail ? 42 : 21;
  for (let i = 0; i < n; i++) {
    let p = i / n,
      y = crownBase + (0.965 - crownBase) * p,
      a = i * 2.399 + kind,
      r =
        fullness *
        (0.038 + (1 - p) * 0.205) *
        (0.67 + random(i * 7 + kind) * 0.78);
    let b = verts.length / 3,
      h = 0.09 + random(i) * 0.097;
    for (let [u, v] of [
      [0, 0],
      [1, 0],
      [0, 1],
      [1, 1],
    ]) {
      let w = (u - 0.5) * r * (0.48 + v * 0.49),
        length = v * r;
      verts.push(
        Math.sin(a) * length + Math.cos(a) * w,
        y + v * h * [0.62, 0.42, -0.25, 0.76][kind] + w * 0.62,
        Math.cos(a) * length - Math.sin(a) * w,
      );
      uv.push(u, v);
    }
    index.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
  }
  let g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(verts, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}
function stamp(scene, geo, mat, rows, shadows = true) {
  if (!rows.length) return;
  let inst = new T.InstancedMesh(geo, mat, rows.length),
    o = new T.Object3D();
  rows.forEach(([p, x, y, z, a, tint], i) => {
    o.position.copy(p);
    o.scale.set(x, y, z);
    o.rotation.y = a;
    o.updateMatrix();
    inst.setMatrixAt(i, o.matrix);
    if (tint) inst.setColorAt(i, tint);
  });
  inst.computeBoundingSphere();
  (scene.userData.clusters ??= []).push(inst);
  inst.castShadow = shadows;
  inst.receiveShadow = true;
  scene.add(inst);
  return inst;
}
// Blender graphs contain named, vertex-colored trees with their origin
// at ground level. Clone geometry per course so scene teardown is safe.
export function blenderTree(i, low) {
  const node = art.vx_forest?.getObjectByName(
    "Tree_" + i + (low ? "_LOD" : ""),
  );
  if (!node?.isMesh || !node.geometry.attributes.color) return null;
  const geo = node.geometry.clone();
  geo.computeBoundingBox();
  const h = geo.boundingBox.max.y - geo.boundingBox.min.y;
  if (!Number.isFinite(h) || h < 0.001) return null;
  geo.scale(1 / h, 1 / h, 1 / h);
  return [geo, new T.MeshLambertMaterial({ vertexColors: true })];
}
// Parts are normalized together to keep the textured canopy on its trunk.
export function blenderDetailedTree(kind) {
  const source = art.vx_forest_detail?.getObjectByName("Tree_" + kind);
  if (!source) return null;
  const parts = [],
    box = new T.Box3();
  source.traverse((node) => {
    if (
      !node.isMesh ||
      !node.geometry?.attributes.position ||
      Array.isArray(node.material)
    )
      return;
    const shape = node.geometry.clone().applyMatrix4(node.matrixWorld);
    shape.computeBoundingBox();
    box.union(shape.boundingBox);
    const authored = node.material;
    const alpha =
      authored.alphaTest > 0 ||
      /canop|foliage|needle|leaf/.test(
        (node.name + authored.name).toLowerCase(),
      );
    for (const value of Object.values(authored))
      if (value?.isTexture) value.userData.shared = true;
    const mat = new T.MeshLambertMaterial({
      color: alpha
        ? [
            0x8caa88, 0x9eb18a, 0x92a9ad, 0xcfbd8c, 0xb0c5a1, 0xcebe93,
            0x95ad93, 0xa3af84,
          ][kind]
        : [
            0x68584d, 0x6a584a, 0x625144, 0x77604d, 0xd4ccb9, 0xa79c85,
            0x625448, 0x896644,
          ][kind],
      map: authored.map || null,
      alphaMap: authored.alphaMap || null,
      vertexColors: !!shape.attributes.color,
      side: alpha ? T.DoubleSide : T.FrontSide,
      depthWrite: true,
      transparent: false,
      alphaTest: alpha && (authored.map || authored.alphaMap) ? 0.37 : 0,
    });
    parts.push([shape, mat]);
  });
  const height = box.max.y - box.min.y;
  if (
    !parts.length ||
    parts.length > 2 ||
    !Number.isFinite(height) ||
    height < 0.001
  )
    return null;
  for (const [shape] of parts) {
    shape.translate(0, -box.min.y, 0);
    shape.scale(1 / height, 1 / height, 1 / height);
  }
  return parts;
}
function scanned(name) {
  let a = art[name]?.children.find((o) => o.isMesh);
  if (!a) return null;
  let geo = a.geometry.clone().applyMatrix4(a.matrixWorld);
  geo.center();
  geo.computeBoundingBox();
  let size = geo.boundingBox.getSize(new T.Vector3());
  geo.scale(1 / size.x, 1 / size.y, 1 / size.z);
  let map = art[name]?.isTexture ? art[name] : art[name + "Map"];
  if (map) map.flipY = false;
  return [
    geo,
    new T.MeshStandardMaterial({
      color: 0xffffff,
      map: map || null,
      roughness: 0.99,
      side: T.DoubleSide,
    }),
  ];
}
export function terrain(scene, t, q, settings) {
  let alpine = t.id === 2 || t.id === 6,
    desert = t.id === 1;
  const alpineTerrain = alpine && settings.Terrain;
  const alpineBackdrop = t.id === 6 ? art.himalaya || art.alps : art.alps;
  // On mountain routes with a photo skyline, foothills already bridge the
  // foreground to the dome. A second double-sided distant surface could cut
  // across that view and waste GPU work, especially around sharp turns.
  if (desert || t.id === 3 || (alpine && !(alpineTerrain && alpineBackdrop)))
    horizon(scene, t, settings.Terrain ? q : 0);
  if (!alpine && !desert) return;
  if (alpineTerrain && !mountainBlenderMesh(scene, t, q))
    mountainMesh(scene, t, q);
  const mixed = alpine && art.mixedforest;
  const variants = mixed ? [0, 1, 2, 3, 4, 5, 6] : [0, 1, 2, 3];
  const density = settings.Vegetation ? (q < 1 ? 1 : 2 + q) : 0;
  const forestTrees = [];
  let trunk = new T.CylinderGeometry(0.006, 0.021, 1, 6).translate(0, 0.46, 0),
    wood = new T.MeshLambertMaterial({
      color: 0x997e60,
      map: art.bark || null,
    });
  const photo = alpine && art.conifers;
  const photoLeaves =
    photo &&
    new T.MeshLambertMaterial({
      map: photo,
      color: 0xb2aa85,
      alphaTest: 0.43,
      side: T.DoubleSide,
    });
  const mixedLeaves =
    mixed &&
    new T.MeshLambertMaterial({
      map: mixed,
      color: t.id === 2 ? 0x9a8957 : 0x92a870,
      alphaTest: 0.46,
      side: T.DoubleSide,
    });
  const hasPhoto = (i) =>
    i >= 4 ? Boolean(mixedLeaves) : Boolean(photoLeaves);
  const crownGeometry = (i, close) =>
    i >= 4
      ? photoCrown(i - 4, close, 3, [0.27, 0.23, 0.25][i - 4])
      : photoCrown(i, close);
  let crowns = (alpine && density ? variants : []).map(
    (i) =>
      (i >= 4 ? mixedLeaves : photoLeaves) ||
      new T.MeshLambertMaterial({
        map: branchMap(i),
        color: [0x8fa881, 0x819875, 0x759375, 0xa1aa73][i],
        alphaTest: 0.34,
        side: T.DoubleSide,
      }),
  );
  let wind = { value: 0 };
  for (let m of new Set(crowns))
    m.onBeforeCompile = (shader) => {
      shader.uniforms.wind = wind;
      shader.vertexShader =
        "uniform float wind;\n" +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\n transformed.x+=.005*position.y*sin(wind+instanceMatrix[3].x*.15+position.y*4.);",
        );
    };
  scene.userData.wind = wind;
  const distant = crowns.map((m, i) =>
    hasPhoto(i) ? [crownGeometry(i, false), m] : distantCrown(m.map),
  );
  const grassShape = alpine && density && q > 0 ? vergeGeometry(random) : null;
  const verge =
    grassShape &&
    new T.MeshLambertMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      color: t.id === 6 ? 0xaab485 : 0xbc9353,
    });
  let boulder = scanned("rock_07"),
    fern = scanned("fern_02"),
    leaves = crowns.map((_, i) =>
      hasPhoto(i) ? crownGeometry(i, q >= 2) : branches(i, q >= 2),
    );
  let centers = Array.from({ length: Math.ceil(t.len / 6) }, (_, i) =>
    t.world(i * 6),
  );
  const slopePoint = (s, side, offset, sink = 0) => {
    const p = t.world(s, side * offset);
    p.y =
      mix(
        t.world(s, side * 9.96, -0.18).y,
        t.world(s, side * 33, -6).y,
        clamp((offset - 9.96) / (33 - 9.96), 0, 1),
      ) - sink;
    return p;
  };
  let safe = (p, d) =>
    !centers.some((v) => (v.x - p.x) ** 2 + (v.z - p.z) ** 2 < (10 + d) ** 2);
  const treeArt = variants.map((i) => [
    q >= 2
      ? blenderDetailedTree(i) || [blenderTree(i, false)].filter(Boolean)
      : [],
    blenderTree(i, true),
  ]);
  const scenery = new Map();
  const stands = [];
  const woodland = alpine && density && art.woodland && art.sprays;
  const sprays =
    woodland &&
    new T.MeshLambertMaterial({
      map: art.sprays,
      alphaTest: 0.32,
      side: T.DoubleSide,
      vertexColors: true,
    });
  const timber =
    woodland &&
    new T.MeshLambertMaterial({
      map: art.bark,
      color: 0xad947a,
      side: T.DoubleSide,
    });
  for (let chunk = 0; chunk < t.len; chunk += 140) {
    if (woodland) {
      const grove = { Fir: [], Maple: [] };
      for (
        let at = chunk + 5;
        at < Math.min(t.len, chunk + 140);
        at += q < 2 ? 17 : 10
      ) {
        if (t.id === 2 && at > 295 && at < 419) continue;
        for (const side of [-1, 1]) {
          const seed = at * side;
          if (
            t.id === 6 &&
            (random(seed + 891) < 0.18 || (side < 0 && at % 48 > 29))
          )
            continue;
          if (
            t.id === 2 &&
            (random(seed + 241) < 0.49 || (at > 35 && at < 138))
          )
            continue;
          const station = at + random(seed) * 5;
          const offset = 11.15 + random(seed + 737) * 1.65;
          const p = slopePoint(station, side, offset, 0.15);
          if (!safe(p, 0.58)) continue;
          const maple =
            t.id === 6 ? random(seed + 623) < 0.73 : random(seed + 623) < 0.025;
          const angle =
            t.at(station).a +
            (side < 0 ? Math.PI : 0) +
            random(seed + 56) * 0.88 -
            0.44;
          const radius = (maple ? 0.93 : 0.67) + random(seed + 45) * 0.27;
          const height = 0.79 + random(seed + 97) * 0.41;
          stands.push({
            station,
            offset,
            height: height * (maple ? 13 : 17),
            sign: side,
            seed,
          });
          grove[maple ? "Maple" : "Fir"].push([
            p,
            radius,
            height,
            radius,
            angle,
          ]);
        }
      }
      for (const [type, rows] of Object.entries(grove))
        if (rows.length) {
          for (const [suffix, mat] of [
            ["Bark", timber],
            ["Sprays", sprays],
          ]) {
            const geo = art.woodland.getObjectByName(type + suffix)?.geometry;
            if (!geo) continue;
            const key = type + suffix;
            if (!scenery.has(key)) scenery.set(key, geo.clone());
            const tree = stamp(scene, scenery.get(key), mat, rows, q > 1);
            tree.name = "Blender roadside " + type + suffix;
            tree.userData.lod = 1;
          }
        }
    }
    let trees = crowns.map(() => []),
      tufts = [],
      logs = [],
      rocks = [],
      plants = [];
    for (let n = chunk; n < Math.min(t.len, chunk + 140); n += 3.6)
      for (let s of [-1, 1]) {
        let rand = (i) => random(n * s + i * 31.879),
          x = 11.5 + rand(2) * 4;
        if (t.id === 2 && n > 295 && n < 419) continue;
        if (rand(1) > (alpine ? 0.64 : 0.53) && boulder) {
          let p = alpine
              ? slopePoint(n, s, x + 2, 0.29)
              : t.world(n, s * (x + 2), -0.72),
            size = 0.9 + rand(3) * (alpine ? 4.7 : 6);
          if (safe(p, size * 0.47))
            rocks.push([
              p,
              size,
              size * (desert ? 3.3 : 1.31),
              size,
              rand(5) * 6,
            ]);
        }
        if (!alpine) continue;
        if (verge)
          for (let b = 0; b < q + 1; b++) {
            const edge = t.id === 6 ? 7.07 : 8.12;
            tufts.push([
              t.world(
                n + rand(45 + b) * 3.4,
                s * (edge + rand(57 + b) * (9.55 - edge)),
                -0.012,
              ),
              0.65 + rand(b + 71) * 0.6,
              0.19 + rand(b + 32) * 0.38,
              0.85,
              rand(73 + b) * 6.28,
            ]);
          }
        if (q > 0 && fern && density && rand(14) > 0.35)
          plants.push([slopePoint(n, s, 10.9, -0.015), 1.6, 0.95, 1.6, n]);
        for (let j = 0; j < density; j++) {
          let offset = x + j * (15.7 / Math.max(3, density - 1)),
            at = n + rand(j) * 4,
            p = slopePoint(at, s, offset, 0.15),
            h =
              (6.5 + rand(j + 8) * 14) *
              (0.86 + 0.14 * Math.cos(n * 0.041 + s));
          if (t.id === 2 && at < 162 && at > 28)
            h *= 0.31 + 0.33 * rand(j + 71);
          if (!safe(p, 1.8) || rand(j + 15) < 0.23) continue;
          const r = rand(j + 91),
            groves = 0.5 + 0.5 * Math.sin(n * 0.033 + s * 1.3);
          const kind =
            mixed &&
            r < (t.id === 2 ? 0.025 + groves * 0.065 : 0.21 + groves * 0.19)
              ? t.id === 6 && (p.y > 12 || rand(j + 83) > 0.6)
                ? 6
                : rand(j + 81) > 0.47
                  ? 4
                  : 5
              : Math.floor(rand(j + 95) * 4);
          const spread = [1, 0.83, 1.1, 0.9, 0.95, 0.94, 1.08][kind];
          const specimen = h * [1, 1.09, 0.94, 1.02, 0.88, 0.75, 0.98][kind];
          let row = [
            p,
            specimen * spread,
            specimen,
            specimen * spread,
            rand(j + 9) * 6,
          ];
          row.openingTree = { s: at, side: s, offset, p };
          if (!hasPhoto(kind)) logs.push(row);
          if (offset < 26)
            forestTrees.push({
              p,
              s: at,
              side: s,
              offset,
              height: specimen,
              kind,
            });
          trees[kind].push([
            ...row,
            hasPhoto(kind)
              ? new T.Color().setScalar(0.81 + rand(j + 37) * 0.29)
              : new T.Color().setHSL(
                  0.235 + rand(j) * 0.074,
                  0.3 + rand(j + 35) * 0.23,
                  0.39 + rand(j + 51) * 0.33,
                ),
            row.openingTree,
          ]);
        }
      }
    if (boulder) stamp(scene, ...boulder, rocks);
    if (fern) stamp(scene, ...fern, plants, false);
    stamp(scene, trunk, wood, logs);
    if (verge) stamp(scene, grassShape, verge, tufts, false);
    // Approximately one tree on each side ~every twenty-four metres is
    // changed to a solid model. Original stand density and the featured
    // wildlife's immediate stems remain untouched; never draw whole hills
    // of triangle-heavy tree meshes when their photo cards suffice.
    const highlights = new Map();
    for (const [kind, rows] of trees.entries()) {
      if (!treeArt[kind][1]) continue;
      for (const row of rows) {
        const { s, side, offset } = row[6];
        if (offset < (s < 123 ? 19.5 : 13) || offset > 24) continue;
        const cell = Math.floor(s / 24) * 2 + (side > 0 ? 1 : 0);
        const before = highlights.get(cell);
        const priority = offset + 1.3 * Math.sin(s * 0.93);
        if (!before || priority < before.priority)
          highlights.set(cell, { priority, row, kind });
      }
    }
    const selected = new Set([...highlights.values()].map(({ row }) => row));
    for (const { row, kind } of highlights.values()) {
      const [, sx, sy, sz, yaw] = row;
      const size = [row[0], sx, sy, sz, yaw];
      const mid = stamp(scene, ...treeArt[kind][1], [size], false);
      const far = stamp(scene, ...distant[kind], [row], false);
      const full = treeArt[kind][0];
      const center = row[0];
      mid.name = "Blender forest LOD " + kind;
      far.name = "Forest distant card " + kind;
      mid.userData.treeBand = { center, phase: 1, hasFull: full.length > 0 };
      far.userData.treeBand = { center, phase: 2, hasFull: full.length > 0 };
      for (const [part, material] of full) {
        const instance = stamp(scene, part, material, [size], false);
        instance.name = "Blender forest near " + kind;
        instance.userData.treeBand = { center, phase: 0, hasFull: true };
      }
    }
    for (let i = 0; i < trees.length; i++)
      trees[i] = trees[i].filter((row) => !selected.has(row));
    trees.forEach((rows, i) => {
      if (!rows.length) return;
      const near = stamp(scene, leaves[i], crowns[i], rows, q >= 2);
      const far = stamp(scene, ...distant[i], rows, false);
      near.userData.openingTrees = rows.map((row) => row[6]);
      far.userData.openingTrees = near.userData.openingTrees;

      far.visible = false;
      near.userData.lod = 1;
      far.userData.lod = 2;
      far.boundingSphere.copy(near.boundingSphere);
      near.receiveShadow = false;
    });
  }
  if (woodland && q >= 2 && t.id === 6) sunMist(scene, t);
  if (settings.Shadows) canopyShade(scene, t, stands);
  if (alpine && forestTrees.length)
    scene.userData.animateForest = createForest(
      scene,
      t,
      forestTrees,
      settings,
    );
}
export function facilities(
  scene,
  t,
  add,
  cube,
  steel,
  white,
  dark,
  sign,
  windows,
) {
  let mat = metal(0xba5038),
    glass = metal(0x2c5362);
  for (let s = 0; s < t.len; s += 12) {
    let a = t.at(s).a,
      pos = (x, y) => t.world(s, x, y);
    if (t.id === 5 && s <= 240) {
      add(cube, steel, pos(-18, -0.14), 17, 0.2, 12.2, a);
      add(cube, white, pos(-25, 3), 10, 7, 12.3, a);
      add(cube, glass, pos(-19.92, 4.5), 0.15, 2.4, 11.8, a);
      add(cube, dark, pos(-19.9, 1.43), 0.21, 3, 10.8, a);
      for (let j = 0; j < 9; j++)
        add(
          cube,
          j % 3 ? mat : white,
          pos(15 + j * 1.2, 0.4 + j * 0.57),
          1.33,
          1,
          12,
          a,
        );
      add(cube, steel, pos(25, 4.4), 0.48, 9, 0.51, a);
      add(cube, white, pos(20, 9), 13, 0.47, 12.4, a, 0, 0.08);
    }
    if (t.id === 3 && s % 36 === 0) {
      let h = 23 + random(s) * 81;
      add(cube, windows[(s / 36) % 3], pos(50, h / 2 - 7), 23, h, 22, a);
      for (let j = 0; j < h / 4; j++)
        add(cube, white, pos(38, 4 * j - 4), 2.6, 0.32, 23, a);
    }
    if (t.id === 6 && s > 230 && s < 415 && s % 24 === 0) {
      add(cube, white, pos(-21, 1), 8, 7, 10, a);
      add(cube, mat, pos(-21, 5), 8.9, 1.2, 11, a);
      add(cube, glass, pos(-16.93, 2), 0.19, 2, 6, a);
    }
    if (t.id === 2 && s > 305 && s < 407) {
      add(cube, steel, pos(0, 9), 24, 1, 14, a);
      for (let side of [-1, 1])
        add(cube, dark, pos(11 * side, 4), 1.4, 10, 14, a);
    }
  }
}
