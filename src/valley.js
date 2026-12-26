import * as T from "three";
import { art } from "./assets.js";

// Keep the distant photographic skyline fixed to world direction, not the HUD.
// Nearby slope, road, rocks and vegetation remain actual 3D geometry.
export function skyline(dome, route) {
  const panorama = route === 6 ? art.himalaya || art.alps : art.alps;
  if (!panorama) return null;
  const mat = dome.material;
  mat.map = panorama;
  mat.toneMapped = false;
  // The sky is the first opaque layer and never writes to the scenery depth.
  // That keeps real terrain in front of the backdrop for all camera angles.
  mat.depthWrite = false;
  dome.renderOrder = -100;
  const mist = { value: new T.Color() },
    sun = { value: new T.Vector3() };
  const offset = { value: new T.Vector2() };
  const haze = { value: 0 },
    glow = { value: 0 },
    daylight = { value: 1 };
  dome.onBeforeRender = () =>
    offset.value
      .set(dome.position.x, dome.position.z)
      .multiplyScalar(route === 7 ? 1 / 14000 : 1 / 9500);
  mat.customProgramCacheKey = () => "valley:" + route;
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { mist, sun, haze, glow, daylight, offset });
    shader.vertexShader =
      "varying vec3 vxRay;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvxRay = position;",
      );
    shader.fragmentShader =
      "varying vec3 vxRay; uniform vec2 offset; uniform vec3 mist,sun; uniform float haze,glow,daylight;\n" +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
        // Translate the eye within a distant mountain sphere for subtle parallax.
        vec3 ray=normalize(vxRay);
        vec3 eye=vec3(offset.x,0.,offset.y);
        float proj=dot(ray,eye);
        vec3 dir=normalize(eye+ray*(sqrt(max(.001,1.-dot(eye,eye)+proj*proj))-proj));
        float lon = atan(dir.x, dir.z) / 6.2831853;
        float u = 1.0 - abs(2.0 * fract(lon + ${route === 2 ? "0.64" : "0.41"}) - 1.0);
        float v = asin(clamp(dir.y, -1.0, 1.0)) * ${route === 6 ? "1.48 + .29" : "1.52 + .31"};
        v += .014*sin(4.*dir.x+3.*dir.z)*offset.y;
        vec3 rgb = texture2D(map, vec2(clamp(u,.002,.998), clamp(v,.008,.992))).rgb;
        rgb = mix(rgb,vec3(.048,.161,.304),smoothstep(.91,1.21,v));
        rgb = mix(rgb,vec3(.034,.058,.047),1.0-smoothstep(-.02,.20,v));
        rgb *= mix(.24,1.08,daylight);
        diffuseColor.rgb *= rgb;
        diffuseColor.rgb = mix(diffuseColor.rgb,mist,haze);
        float angle = max(0.0,dot(dir,sun));
        diffuseColor.rgb += glow * vec3(1.0,.76,.49) * (.12*pow(angle,7.0)+.19*pow(angle,120.0));
      `,
      );
  };
  return (scene, light, day, weather, warmth) => {
    haze.value = [0.03, 0.31, 0.51, 0.7, 0.93, 0.56][weather] ?? 0.03;
    mist.value.copy(scene.fog.color).multiplyScalar(0.72);
    sun.value.copy(light.position).sub(light.target.position).normalize();
    daylight.value = day;
    glow.value = weather ? 0 : day * (0.25 + warmth * 0.45);
  };
}

export function vergeGeometry(random) {
  const xyz = [],
    colors = [];
  for (let i = 0; i < 26; i++) {
    const a = random(i + 39) * 6.283,
      r = 0.52 * Math.sqrt(random(i + 6));
    const x = Math.sin(a) * r,
      z = Math.cos(a) * r;
    const h = 0.21 + random(i) * 0.58,
      lean = h * 0.31,
      width = 0.012 + random(i + 51) * 0.018;
    const dx = Math.cos(a) * width,
      dz = Math.sin(a) * width;
    const tip = 0.42 + random(i + 4) * 0.41;
    xyz.push(
      x - dx,
      -0.05,
      z - dz,
      x + dx,
      -0.05,
      z + dz,
      x + Math.sin(a) * lean,
      h,
      z + Math.cos(a) * lean,
    );
    colors.push(
      0.21,
      0.23,
      0.09,
      0.32,
      0.37,
      0.14,
      tip,
      tip * 0.98,
      tip * 0.43,
    );
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

// The atlas contains four independent full-tree photographs, normalized to the
// same trunk center and baseline; bent intersecting planes supply depth near cars.
export function photoCrown(kind, close, slots = 4, width = null) {
  const position = [],
    uv = [],
    indices = [];
  const count = close ? 3 : 2;
  const halfWidth = width ?? [0.21, 0.155, 0.225, 0.205][kind];
  for (let j = 0; j < count; j++) {
    const a = (j * Math.PI) / count,
      offset = position.length / 3;
    for (let i = 0; i <= 4; i++) {
      const x = (i / 2 - 1) * halfWidth;
      const bend = close ? Math.sin((i * Math.PI) / 2) * 0.029 : 0;
      for (const y of [0, 1]) {
        position.push(
          x * Math.cos(a) + bend * Math.sin(a),
          y,
          x * Math.sin(a) - bend * Math.cos(a),
        );
        uv.push((kind + 0.002 + i * 0.249) / slots, 0.003 + 0.994 * y);
      }
      if (i) {
        const b = offset + i * 2;
        indices.push(b - 2, b, b - 1, b, b + 1, b - 1);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(position, 3));
  geo.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
