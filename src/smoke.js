import * as T from "three";
import { clamp } from "./track.js";

const SIZE = 64,
  VARIANTS = 4;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
function noise(x, y, seed) {
  const ix = Math.floor(x),
    iy = Math.floor(y);
  const u = smooth(0, 1, x - ix),
    v = smooth(0, 1, y - iy);
  const hash = (a, b) => {
    let n =
      Math.imul(a + seed * 31, 0x45d9f3b) ^
      Math.imul(b - seed * 53, 0x119de1f3);
    n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
    return ((n ^ (n >>> 12)) >>> 0) / 4294967295;
  };
  const a = hash(ix, iy) * (1 - u) + hash(ix + 1, iy) * u;
  const b = hash(ix, iy + 1) * (1 - u) + hash(ix + 1, iy + 1) * u;
  return a * (1 - v) + b * v;
}
function smokeAtlas() {
  const width = SIZE * VARIANTS;
  const pixels = new Uint8Array(width * SIZE * 4);
  for (let k = 0; k < VARIANTS; k++)
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const u = (x + 0.5) / SIZE,
          v = (y + 0.5) / SIZE;
        const n = (m, j) => noise(u * m + k * 19.7, v * m + k * 11.3, j);
        const w = 0.56 * n(4.9, 16) + 0.29 * n(10.6, 29) + 0.15 * n(23, 43);
        const px = 2 * u - 1 + 0.27 * (n(5, 112) - 0.5);
        const py = 2 * v - 1 + 0.31 * (n(5, 91) - 0.5);
        const c1 = Math.hypot(px + 0.25, 1.39 * (py - 0.03));
        const c2 = Math.hypot(px - 0.27, 1.61 * (py + 0.18));
        const c3 = Math.hypot(1.17 * (px + 0.03), 1.24 * (py - 0.27));
        const shape =
          1 -
          smooth(
            0.15,
            0.96,
            Math.min(c1, c2 + 0.09, c3 + 0.04) + 0.5 * (w - 0.49),
          );
        const edge = smooth(0.012, 0.15, Math.min(u, v, 1 - u, 1 - v));
        const grain = smooth(0.19, 0.79, w);
        const i = (y * width + k * SIZE + x) * 4;
        const gray = Math.round(195 + grain * 60);
        pixels.set(
          [
            gray,
            gray,
            gray,
            Math.round(240 * edge * shape * (0.2 + grain * 0.8)),
          ],
          i,
        );
      }
  const atlas = new T.DataTexture(pixels, width, SIZE);
  atlas.magFilter = T.LinearFilter;
  atlas.minFilter = T.LinearMipmapLinearFilter;
  atlas.generateMipmaps = true;
  atlas.needsUpdate = true;
  return atlas;
}
let texture;

const vertexShader = `
  attribute vec3 center;
  attribute vec4 shape;
  attribute vec4 tint;
  varying vec2 texel;
  varying vec4 shade;
  varying float depth;
  void main() {
    vec4 eye = modelViewMatrix * vec4(center, 1.0);
    depth = -eye.z;
    float c = cos(shape.z), s = sin(shape.z);
    eye.xy += mat2(c, s, -s, c) * (position.xy * shape.xy);
    gl_Position = projectionMatrix * eye;
    // Half-texel padding prevents samples crossing between sprite cells.
    texel = vec2((shape.w + mix(.033,.967,uv.x)) * .25, mix(.016,.984,uv.y));
    shade = tint;
  }
`;
const fragmentShader = `
  uniform sampler2D atlas;
  uniform vec3 mist;
  uniform vec2 fogRange;
  varying vec2 texel;
  varying vec4 shade;
  varying float depth;
  void main() {
    vec4 plume = texture2D(atlas, texel);
    float fog = smoothstep(fogRange.x, fogRange.y, depth);
    float opacity = shade.a * plume.a * smoothstep(.5, 1.45, depth) * (1.0 - fog);
    if (opacity < .007) discard;
    gl_FragColor = vec4(mix(shade.rgb * plume.r, mist, fog), opacity);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
const REAR_LEFT = 0,
  REAR_RIGHT = 1;
const limits = [14, 24, 34, 48, 58];
const ash = new T.Color(0x9ba4a8),
  dust = new T.Color(0xb0926e),
  wet = new T.Color(0xc2d6df),
  spark = new T.Color(0xffa95d),
  flame = new T.Color(0x40c0ff);
const RAND = Math.random;
export function tireSmoke(scene) {
  texture ??= smokeAtlas();
  const cap = limits.at(-1),
    geometry = new T.InstancedBufferGeometry();
  const quad = new T.PlaneGeometry(1, 1);
  geometry.setIndex(quad.index);
  geometry.setAttribute("position", quad.getAttribute("position"));
  geometry.setAttribute("uv", quad.getAttribute("uv"));
  quad.dispose();
  const attribute = (name, size) => {
    const a = new T.InstancedBufferAttribute(
      new Float32Array(cap * size),
      size,
    );
    a.setUsage(T.DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  };
  const center = attribute("center", 3),
    shape = attribute("shape", 4),
    tint = attribute("tint", 4);
  const mat = new T.ShaderMaterial({
    uniforms: {
      atlas: { value: texture },
      mist: { value: new T.Color() },
      fogRange: { value: new T.Vector2(90, 1200) },
    },
    vertexShader,
    fragmentShader,
    depthWrite: false,
    transparent: true,
  });
  // release() must not dispose the single reusable atlas between races.
  const cloud = new T.Mesh(geometry, mat);
  cloud.frustumCulled = false;
  cloud.renderOrder = 3;
  cloud.visible = false;
  geometry.instanceCount = 0;
  scene.add(cloud);
  const slots = Array.from({ length: cap }, () => ({
    pos: new T.Vector3(),
    vel: new T.Vector3(),
    age: 0,
    life: 0,
  }));
  const visible = [];
  const anchors = [new T.Vector3(), new T.Vector3()],
    previous = [new T.Vector3(), new T.Vector3()];
  const origin = new T.Vector3(),
    wind = new T.Vector3();
  let write = 0,
    budget = 0,
    anchored = false,
    sparkCooldown = 0,
    flameCooldown = 0;
  let previousClock = -Infinity;
  const emit = (position, type, strength, angle, car, limit) => {
    const a = slots[write++ % limit],
      variation = RAND();
    const heat = type === 3 || type === 4;
    a.pos.copy(position);
    a.pos.x += (RAND() - 0.5) * 0.21;
    a.pos.z += (RAND() - 0.5) * 0.17;
    const drift = clamp(car.side * 0.09, -1.4, 1.4);
    a.vel.set(
      Math.sin(angle) * -(heat ? 9 : 0.3 + Math.abs(car.v) * 0.044) -
        Math.cos(angle) * drift +
        (RAND() - 0.5) * 0.66,
      heat ? 0.29 + RAND() * 1.15 : 0.23 + RAND() * 0.31,
      Math.cos(angle) * -(heat ? 9 : 0.3 + Math.abs(car.v) * 0.044) +
        Math.sin(angle) * drift +
        (RAND() - 0.5) * 0.66,
    );
    a.age = 0;
    a.life = heat
      ? 0.16 + variation * 0.18
      : type === 2
        ? 0.52 + variation * 0.33
        : 1.02 + variation * 0.7;
    a.seed = RAND() * 9;
    a.variant = Math.floor(RAND() * VARIANTS);
    a.width = heat
      ? 0.16 + variation * 0.15
      : (0.38 + variation * 0.31) * strength;
    a.height = heat
      ? 0.11 + variation * 0.14
      : (0.21 + variation * 0.19) * strength;
    a.alpha = heat
      ? 0.66
      : (type === 2 ? 0.25 : type === 1 ? 0.28 : 0.36) * strength;
    a.type = type;
    a.roll = (RAND() - 0.5) * 1.2;
    a.spin = (RAND() - 0.5) * 0.96;
    a.color = [ash, dust, wet, spark, flame][type];
  };
  return (dt, settings, r, model, camera) => {
    if (!settings.Particles) {
      for (const a of slots) a.life = 0;
      cloud.visible = false;
      budget = 0;
      anchored = false;
      return;
    }
    if (r.clock < previousClock - 0.3) {
      for (const a of slots) a.life = 0;
      budget = 0;
      anchored = false;
    }
    previousClock = r.clock;
    const limit = limits[settings.Quality] ?? limits[2];
    const car = r.me,
      velocity = Math.abs(car.v),
      frame = Math.min(Math.max(dt, 0), 0.095);
    const rainy = r.options.Weather === 2 || r.options.Weather === 3;
    const grit =
      velocity > 4 && (car.dirt || Math.abs(car.x) > 7.6 || r.track === 6);
    const slip = clamp(
      (Math.abs(car.slide) - 0.11) * 1.8 + Math.abs(car.side) * 0.044,
      0,
      1,
    );
    const drift =
      velocity > 8 &&
      (r.drifting ||
        (slip > 0.29 && (car.brake || Math.abs(car.steer) > 0.55)));
    const spray = velocity > 10 && rainy;
    const type = spray ? 2 : grit ? 1 : 0;
    const emitting = drift || grit || spray;
    const heading = r.t.at(car.s).a - (car.slide || 0);
    if (frame && model && (emitting || car.boost || r.impact > 0.04)) {
      const tires = model.wheels.filter((w) => w.f < 0);
      if (tires.length === 2) {
        model.root.updateWorldMatrix(true, false);
        for (const j of [REAR_LEFT, REAR_RIGHT]) {
          const w = tires[j];
          anchors[j]
            .set(w.pivot.position.x, 0.13, w.pivot.position.z - 0.12)
            .applyMatrix4(model.root.matrixWorld);
        }
        const speedFactor = clamp(velocity / 44, 0, 1);
        const strength =
          grit || spray ? 0.68 + speedFactor * 0.37 : 0.78 + slip * 0.45;
        if (emitting) {
          budget +=
            frame *
            Math.min(6 + settings.Quality * 2, 4 + speedFactor * 5 + slip * 7);
          let n = Math.min(3, Math.floor(budget));
          budget -= n;
          for (let i = 0; i < n; i++)
            for (const j of [REAR_LEFT, REAR_RIGHT]) {
              origin.copy(anchors[j]);
              if (anchored && anchors[j].distanceToSquared(previous[j]) < 36)
                origin.lerp(previous[j], (n - i) / (n + 1));
              emit(origin, type, strength * (j ? 1 : 0.9), heading, car, limit);
            }
        } else budget = 0;
        sparkCooldown -= frame;
        if (sparkCooldown <= 0 && r.impact > 0.08 && velocity > 3) {
          emit(anchors[Math.round(RAND())], 3, 1, heading, car, limit);
          sparkCooldown = 0.09;
        }
        flameCooldown -= frame;
        if (
          flameCooldown <= 0 &&
          car.boost &&
          (settings.Quality > 0 || !emitting)
        ) {
          origin.copy(anchors[0]).add(anchors[1]).multiplyScalar(0.5);
          origin.y += 0.13;
          wind.set(Math.sin(heading) * -0.48, 0, Math.cos(heading) * -0.48);
          origin.add(wind);
          emit(origin, 4, 1, heading, car, limit);
          flameCooldown = 0.08;
        }
        previous[0].copy(anchors[0]);
        previous[1].copy(anchors[1]);
        anchored = true;
      }
    } else if (frame) {
      anchored = false;
      budget = 0;
    }
    visible.length = 0;
    for (const a of slots)
      if (a.life > a.age) {
        a.age = Math.min(a.age + frame, a.life);
        if (a.age === a.life) continue;
        if (frame) {
          a.pos.addScaledVector(a.vel, frame);
          const heat = a.type >= 3;
          if (!heat) {
            a.pos.x += (0.31 + Math.sin(a.seed + a.age * 4) * 0.17) * frame;
            a.pos.z += Math.cos(a.seed - a.age * 3) * 0.22 * frame;
          }
          const drag = Math.exp(-frame * (heat ? 4.5 : 0.65));
          a.vel.x *= drag;
          a.vel.z *= drag;
        }
        a.distance = a.pos.distanceToSquared(camera.position);
        visible.push(a);
      }
    visible.sort((a, b) => b.distance - a.distance);
    for (let i = 0; i < visible.length; i++) {
      const a = visible[i],
        t = a.age / a.life;
      const heat = a.type >= 3,
        bloom = 1 - (1 - t) * (1 - t);
      const alpha =
        a.alpha *
        (heat
          ? 1 - t
          : (0.57 + 0.43 * smooth(0, 0.16, t)) * (1 - smooth(0.09, 1, t)));
      center.setXYZ(i, a.pos.x, a.pos.y, a.pos.z);
      shape.setXYZW(
        i,
        a.width + bloom * (heat ? 0.22 : 1.53),
        a.height + bloom * (heat ? 0.05 : 0.72),
        a.roll + t * a.spin,
        a.variant,
      );
      tint.setXYZW(i, a.color.r, a.color.g, a.color.b, alpha);
    }
    cloud.visible = !!visible.length;
    geometry.instanceCount = visible.length;
    center.needsUpdate = shape.needsUpdate = tint.needsUpdate = cloud.visible;
    if (scene.fog) {
      mat.uniforms.mist.value.copy(scene.fog.color);
      mat.uniforms.fogRange.value.set(scene.fog.near, scene.fog.far);
    }
  };
}
