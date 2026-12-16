import * as T from "three";
import { art } from "./assets.js";
import { surface } from "./car.js";

// Read the Blender section at local Z=0 and sweep it through the same samples
// as the paint strips. Avoid a second road mesh or changes to driving heights.
export function sweep(scene, track, steps, key, width, material) {
  if (track.id !== 2 && track.id !== 6) return false;
  const data = art.woodland?.getObjectByName(key)?.geometry.attributes;
  if (!data?.color) return false;
  const section = [];
  for (let i = 0; i < data.position.count; i++) {
    if (Math.abs(data.position.getZ(i)) > 0.001) continue;
    const x = data.position.getX(i),
      y = data.position.getY(i);
    if (!section.some((p) => p.x === x && p.y === y))
      section.push({ x, y, c: data.color.getX(i) });
  }
  const asphalt = key === "Pavement";
  section.sort((a, b) => (asphalt ? a.x - b.x : a.y - b.y || a.x - b.x));
  if (section.length < 2) return false;
  const rows = [],
    tints = [],
    uv = [];
  for (let i = 0; i <= steps; i++) {
    const s = (i * track.len) / steps;
    rows.push(
      section.map(({ x, y, c }) => {
        const wear = asphalt ? 0.965 + 0.035 * Math.sin(s * 0.15 + 4 * x) : 1;
        tints.push(c * wear, c * wear, c * wear);
        uv.push((x + 1) * 0.5, i / steps);
        return track.world(s, x * width, y).toArray();
      }),
    );
  }
  material.vertexColors = true;
  const obj = surface(scene, material, rows);
  obj.name = "Blender " + key;
  obj.geometry.setAttribute("color", new T.Float32BufferAttribute(tints, 3));
  obj.geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  obj.receiveShadow = true;
  obj.castShadow = !asphalt;
  return true;
}

// The moving shadow map only covers the nearest 84 m. Project distant crown
// silhouettes onto the banked verge as a single transparent draw per side.
export function canopyShade(scene, t, stands) {
  if (!art.conifers || !stands.length) return;
  const layers = [];
  for (const side of [-1, 1]) {
    const positions = [],
      uv = [],
      index = [];
    for (const { station, offset, height, seed, sign } of stands) {
      if (side !== sign) continue;
      const start = positions.length / 3;
      const slot = Math.abs(seed) % 4;
      const length = height * 1.42;
      const steps = 14;
      for (let j = 0; j <= steps; j++) {
        const d = j / steps;
        const x = side * (offset - d * length);
        for (let k = 0; k < 2; k++) {
          const s = station - d * length * 0.39 + (k - 0.5) * height * 0.44;
          const p = t.world(s, T.MathUtils.clamp(x, -9.75, 9.75), 0.032);
          positions.push(...p.toArray());
          uv.push((slot + 0.01 + 0.98 * k) / 4, d);
        }
        const i = start + 2 * j;
        if (j) index.push(i - 2, i - 1, i, i, i - 1, i + 1);
      }
    }
    if (!index.length) continue;
    const geometry = new T.BufferGeometry();
    geometry.setAttribute(
      "position",
      new T.Float32BufferAttribute(positions, 3),
    );
    geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    geometry.setIndex(index);
    const mat = new T.MeshBasicMaterial({
      color: 0x0b1a2d,
      map: art.conifers,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    mat.forceSinglePass = true;
    const layer = new T.Mesh(geometry, mat);
    layer.name = "Road canopy penumbra";
    scene.add(layer);
    layers.push({ side, mat });
  }
  scene.userData.shade = (day, cloud, angle, s) => {
    const heading = t.at(s).a;
    const across =
      31 * Math.sin(heading) - 87 * Math.cos(angle) * Math.cos(heading);
    for (const { side, mat } of layers)
      mat.opacity =
        0.43 * day * cloud * T.MathUtils.smoothstep(side * across, 0, 62);
  };
}

// Layer translucent sunlit mist in a few clearings. Each ribbon extends along
// the actual sun vector, with depth testing against the canopy and the cars.
export function sunMist(scene, track) {
  const roots = [],
    offset = [],
    uv = [];
  for (let s = 37; s < track.len; s += 48) {
    for (let k = 0; k < 4; k++) {
      const center = track.world(s + k * 1.76, Math.sin(s * 3) * 5, 0);
      for (const [x, y] of [
        [-1, 0],
        [1, 0],
        [-1, 1],
        [1, 0],
        [1, 1],
        [-1, 1],
      ]) {
        roots.push(...center.toArray());
        offset.push((k === 0 ? 7 : 1.2) * x, 18 * y);
        uv.push(x, y);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(roots, 3));
  geo.setAttribute("shift", new T.Float32BufferAttribute(offset, 2));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  const ray = { value: new T.Vector3() },
    strength = { value: 0 };
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { ray, strength },
    vertexShader: `attribute vec2 shift;uniform vec3 ray;varying vec2 coord;varying float fade;
    void main(){
      vec3 p=position+ray*shift.y;
      vec4 eye=viewMatrix*vec4(p,1.);
      eye.x+=shift.x*(1.-uv.y*.45);
      fade=smoothstep(3.,14.,-eye.z)*(1.-smoothstep(38.,91.,-eye.z));
      coord=uv;
      gl_Position=projectionMatrix*eye;
    }`,
    fragmentShader: `varying vec2 coord;varying float fade;uniform float strength;
   void main(){
    float f=pow(1.-abs(coord.x),2.)*sin(coord.y*3.14159265);
    gl_FragColor=vec4(1.,.843,.56,strength*fade*f);
   }`,
  });
  mat.forceSinglePass = true;
  const mist = new T.Mesh(geo, mat);
  mist.name = "Morning forest light";
  scene.add(mist);
  scene.userData.sunMist = (light, day, weather) => {
    ray.value.copy(light.position).sub(light.target.position).normalize();
    strength.value = weather ? 0 : day * 0.26;
    mist.visible = strength.value > 0;
  };
}
