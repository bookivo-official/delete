import * as T from "three";
import { ImprovedNoise } from "three/addons/math/ImprovedNoise.js";
import { art } from "./assets.js";

const noise = new ImprovedNoise();
const { clamp, lerp, smoothstep } = T.MathUtils;

// Road-safe foothill field. The authored road and shoulders retain full control
// inside their corridor; the surrounding mesh rises into real, lit ridgelines.
export function mountainField(track) {
  const points = Array.from({ length: Math.ceil(track.len / 7) }, (_, i) =>
    track.at(i * 7),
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
  const height = (x, z) => {
    let near = null,
      d2 = Infinity;
    for (const p of points) {
      const d = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (d < d2) {
        d2 = d;
        near = p;
      }
    }
    const d = Math.sqrt(d2),
      dx = x - cx,
      dz = z - cz;
    const valley = near.y - lerp(11.8, 8.1, smoothstep(d, 14, 42));
    if (d < 39) return valley;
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
    return lerp(valley, massif, smoothstep(d, 39, cold ? 205 : 172));
  };
  return { height, cx, cz, radius, cold, seed };
}

export function mountainMesh(scene, track, quality) {
  const f = mountainField(track);
  const cells = [72, 88, 104, 124, 146][quality] || 104;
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
