import * as T from "three";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
import { art } from "./assets.js";

const noise = new ImprovedNoise();
const { clamp, lerp, smoothstep } = T.MathUtils;

// Road-safe foothill field. The authored road and shoulders retain full control
// inside their corridor; the surrounding mesh rises into real, lit ridgelines.
export function mountainField(track) {
  const points = Array.from({ length: Math.ceil(track.len / 6) }, (_, i) =>
    track.at(i * 6),
  );
  const cx =
    (Math.min(...points.map((p) => p.x)) +
      Math.max(...points.map((p) => p.x))) /
    2;
  const cz =
    (Math.min(...points.map((p) => p.z)) +
      Math.max(...points.map((p) => p.z))) /
    2;
  const cold = track.id === 6;
  const radius = cold ? 690 : 635;
  const seed = cold ? 7.1 : 2.4;

  // Work with continuous road segments, rather than independent sample points.
  // A spatial index keeps terrain generation bounded without creating any
  // height discontinuity: a segment can only matter inside its influence radius.
  const influence = 280;
  const size = 56;
  const bins = new Map();
  for (let i = 0; i < points.length; i++) {
    const a = points[i],
      b = points[(i + 1) % points.length];
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const inv = 1 / Math.max(0.0001, dx * dx + dz * dz);
    const segment = { x: a.x, y: a.y, z: a.z, dx, dy: b.y - a.y, dz, inv };
    for (
      let bx = Math.floor((Math.min(a.x, b.x) - influence) / size);
      bx <= Math.floor((Math.max(a.x, b.x) + influence) / size);
      bx++
    )
      for (
        let bz = Math.floor((Math.min(a.z, b.z) - influence) / size);
        bz <= Math.floor((Math.max(a.z, b.z) + influence) / size);
        bz++
      ) {
        const key = bx * 4096 + bz;
        if (!bins.has(key)) bins.set(key, []);
        bins.get(key).push(segment);
      }
  }
  let maxLinks = 0;
  for (const list of bins.values()) maxLinks = Math.max(maxLinks, list.length);
  const levels = new Float32Array(maxLinks),
    distances = new Float32Array(maxLinks);

  const height = (x, z) => {
    const dx = x - cx,
      dz = z - cz;
    const ridgeX = cold ? 0.78 : 0.56,
      ridgeZ = cold ? -0.56 : -0.82;
    const across = (dx * ridgeX + dz * ridgeZ) / 115;
    const along = (-dx * ridgeZ + dz * ridgeX) / 167;
    const face =
      0.48 +
      0.52 * Math.cos(across + noise.noise(dx / 205, dz / 242, seed) * 2.1);
    const fold = 1 - Math.abs(noise.noise(dx / 138, dz / 138, seed));
    const broken =
      noise.noise(dx / 51, dz / 47, seed + 2.75) * 18 +
      noise.noise(dx / 19, dz / 20, seed + 4.2) * 6 +
      noise.noise(dx / 9.7, dz / 8.1, seed + 1.3) * 2;
    const crest = Math.pow(Math.max(0, face), 1.33) * (cold ? 98 : 81);
    const cuts = 0.69 + 0.31 * Math.cos(along + seed);
    const border = Math.max(Math.abs(dx), Math.abs(dz));
    const taper = 1 - smoothstep(border, radius * 0.78, radius * 0.995);
    const massif =
      -19 + taper * ((crest + fold ** 3 * (cold ? 70 : 54)) * cuts + broken);

    const key = Math.floor(x / size) * 4096 + Math.floor(z / size);
    const candidates = bins.get(key);
    if (!candidates) return massif;
    let nearest = Infinity,
      cut = Infinity,
      used = 0;
    for (const s of candidates) {
      const px = x - s.x,
        pz = z - s.z;
      const u = clamp((px * s.dx + pz * s.dz) * s.inv, 0, 1);
      const d2 = (px - u * s.dx) ** 2 + (pz - u * s.dz) ** 2;
      if (d2 > influence * influence) continue;
      const d = Math.sqrt(d2),
        y = s.y + u * s.dy;
      nearest = Math.min(nearest, d);
      levels[used] = y;
      distances[used++] = d;
      // Separate lower envelope protects every road strand, even where
      // another loop at a different elevation falls inside the same valley.
      cut = Math.min(
        cut,
        y - 10.8 + 0.12 * d + 0.0034 * Math.max(0, d - 20) ** 2,
      );
    }

    const end = cold ? 218 : 186;
    if (nearest >= end) return Math.min(massif, cut);
    // Blend plausible adjacent elevations across switchbacks and saddles.
    // The wide foothill blend avoids the old Voronoi walls, without lowering
    // or modifying the authored drivable road itself.
    const width = lerp(11, 61, smoothstep(nearest, 9, 95));
    let ySum = 0,
      wSum = 0;
    for (let i = 0; i < used; i++) {
      const w = 1 - smoothstep(distances[i] - nearest, 0, width);
      ySum += w * w * levels[i];
      wSum += w * w;
    }
    const valley =
      ySum / Math.max(0.0001, wSum) -
      lerp(12.1, 8.3, smoothstep(nearest, 13, 44));
    return Math.min(cut, lerp(valley, massif, smoothstep(nearest, 34, end)));
  };
  return { height, cx, cz, radius, cold, seed };
}

export function mountainMesh(scene, track, quality, cellsOverride = null) {
  const f = mountainField(track);
  // Preserve the corridor's sampling density even on Very Low; saves more
  // geometry by not drawing the overlapping distant annulus (see nature.js).
  const cells = cellsOverride ?? ([78, 88, 102, 116, 132][quality] || 102);
  const geo = new T.PlaneGeometry(f.radius * 2, f.radius * 2, cells, cells);
  geo.rotateX(-Math.PI / 2);
  const p = geo.attributes.position,
    uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + f.cx,
      z = p.getZ(i) + f.cz;
    p.setXYZ(i, x, f.height(x, z), z);
    uv.setXY(i, x / 21, z / 21);
  }
  // Cap remaining silhouette spikes at coarse LODs. The two directional
  // sweeps form a lower envelope: no road-safe point is ever raised.
  const row = cells + 1;
  const rise = ((f.radius * 2) / cells) * 1.58;
  for (let i = 0; i < p.count; i++) {
    let y = p.getY(i);
    if (i % row) y = Math.min(y, p.getY(i - 1) + rise);
    if (i >= row) y = Math.min(y, p.getY(i - row) + rise);
    p.setY(i, y);
  }
  for (let i = p.count - 1; i >= 0; i--) {
    let y = p.getY(i);
    if ((i + 1) % row) y = Math.min(y, p.getY(i + 1) + rise);
    if (i + row < p.count) y = Math.min(y, p.getY(i + row) + rise);
    p.setY(i, y);
  }
  geo.computeVertexNormals();
  const col = [],
    norm = geo.attributes.normal;
  const moss = new T.Color(f.cold ? 0x4b5748 : 0x56664a);
  const deep = new T.Color(f.cold ? 0x333f3c : 0x3f4d36);
  const stone = new T.Color(f.cold ? 0x6d736f : 0x74766b);
  const frost = new T.Color(0xa0aba9);
  const c = new T.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const decomp = noise.noise(x / 38, z / 44, 11.1);
    const steep = 1 - norm.getY(i),
      band = 0.5 + 0.5 * Math.sin(y * 0.32 + x * 0.019 + z * 0.011);
    const rocky = smoothstep(
      steep + (band - 0.5) * 0.12 + decomp * 0.21,
      0.11,
      0.49,
    );
    const snow =
      smoothstep(y + decomp * 24, f.cold ? 88 : 106, f.cold ? 128 : 153) *
      (1 - smoothstep(steep, 0.23, 0.57));
    c.copy(deep)
      .lerp(moss, smoothstep(decomp, -0.42, 0.49))
      .lerp(stone, rocky)
      .lerp(frost, snow * 0.62);
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new T.Float32BufferAttribute(col, 3));
  const mat = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 1,
    map: art.rock_face_03Diffuse || null,
  });
  mat.customProgramCacheKey = () => "vx3-mountains";
  mat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `
      #ifdef USE_MAP
        vec3 grit = texture2D(map,vMapUv).rgb;
        diffuseColor.rgb *= .75 + grit*.87;
      #endif
    `,
    );
  };
  const terrain = new T.Mesh(geo, mat);
  terrain.receiveShadow = true;
  terrain.name =
    track.id === 6 ? "Himalayan granite slopes" : "Alpine foothills";
  scene.add(terrain);
}

export function mountainBlenderMesh(scene, track, quality = 3) {
  const name = track.id === 6 ? "himalaya" : "alpine";
  const key = "vx_mountain_" + name;
  const model =
    quality <= 1
      ? art[key + "_low"] || art[key]
      : art[key] || art[key + "_low"];
  let baked;
  model?.traverse((node) => {
    if (
      node.isMesh &&
      node.geometry?.getAttribute("normal") &&
      node.geometry?.getAttribute("color")
    )
      baked = node;
  });
  if (!baked) return false;
  const geometry = baked.geometry.clone().applyMatrix4(baked.matrixWorld);
  const material = baked.material.clone();
  material.roughness = 0.98;
  material.envMapIntensity = 0.35;
  const terrain = new T.Mesh(geometry, material);
  terrain.name = "Blender " + name + " mountain";
  terrain.receiveShadow = true;
  scene.add(terrain);
  return true;
}
