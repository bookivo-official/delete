import { skyline } from "./valley.js";
import * as T from "three";
import { art } from "./assets.js";
import { mesh } from "./car.js";
export const periods = [
  "Track default",
  "Dawn",
  "Midday",
  "Golden hour",
  "Sunset",
  "Night",
  "Dynamic",
];
export const forecasts = [
  "Clear",
  "Overcast",
  "Light rain",
  "Heavy rain",
  "Fog",
  "Snow",
];
export function climate(scene, dome, t, settings, o, road, lamps, windows) {
  let q = settings.Quality,
    weather = o.Weather || 0,
    rain = weather === 2 || weather === 3,
    snow = weather === 5;
  let [hem, sun, edge] = scene.children.filter((obj) => obj.isLight),
    phase = o.Time || [5, 4, 3, 3, 5, 2, 1, 3][t.id];
  const alpine = t.id === 2 || t.id === 6 || t.id === 7;
  const lightSky = art.sky,
    sky = dome.material;
  let original = sky.map;
  if (lightSky) {
    sky.map = lightSky;
    original?.dispose();
  }
  const panorama = alpine && settings.Terrain ? skyline(dome, t.id) : null;
  let stars = new T.BufferGeometry();
  let list = [];
  for (let i = 0; i < 900; i++)
    list.push(
      (Math.random() - 0.5) * 2200,
      Math.random() * 800,
      (Math.random() - 0.5) * 2200,
    );
  stars.setAttribute("position", new T.Float32BufferAttribute(list, 3));
  let night = new T.Points(
    stars,
    new T.PointsMaterial({
      color: 0xffffff,
      fog: false,
      size: 1.4,
      sizeAttenuation: false,
    }),
  );
  scene.add(night);
  let shadows = settings.Shadows && q > 1;
  if (shadows) {
    sun.castShadow = true;
    let shadow = sun.shadow;
    Object.assign(shadow.camera, {
      left: -42,
      right: 42,
      bottom: -42,
      top: 42,
      near: 0.8,
      far: 220,
    });
    shadow.camera.updateProjectionMatrix();
    shadow.mapSize.setScalar([0, 0, 512, 1024, 2048][q]);
    shadow.bias = -0.00038;
    shadow.normalBias = 0.04;
    scene.add(sun.target);
  }
  let particles = null;
  if (settings.WeatherFX && (rain || snow)) {
    let g = new T.BufferGeometry(),
      n = (weather === 3 ? 380 : 170) * (q + 1);
    let values = new Float32Array(n * (rain ? 6 : 3));
    for (let i = 0; i < values.length; i += rain ? 6 : 3) {
      values[i] = Math.random() * 36 - 18;
      values[i + 1] = Math.random() * 25 - 9;
      values[i + 2] = Math.random() * 36 - 18;
    }
    g.setAttribute("position", new T.BufferAttribute(values, 3));
    particles = rain
      ? new T.LineSegments(
          g,
          new T.LineBasicMaterial({
            color: 0xb9d8ff,
            transparent: true,
            opacity: 0.36,
          }),
        )
      : new T.Points(g, new T.PointsMaterial({ color: 0xffffff, size: 0.075 }));
    particles.frustumCulled = false;
    scene.add(particles);
  }
  const shades = [0x7493b0, 0x937b89, 0x738fae, 0x485a70, 0xc6d3db, 0xb5c9d6];
  let wet = rain || !t.id;
  road.roughness = wet ? 0.21 : 0.81;
  road.metalness = wet ? 0.36 : 0.036;
  if (snow) road.color.set(0xeef8ff);
  return (camera, r, dt) => {
    let hour =
      phase === 6
        ? (5 + r.clock / 7) % 24
        : [0, 7, 12, 16.35, 17.78, 23][phase];
    let a = ((hour - 6) * Math.PI) / 12,
      day = T.MathUtils.smoothstep(Math.sin(a), -0.17, 0.32),
      elevation = Math.max(0.08, Math.sin(a));
    let warmth = 1 - T.MathUtils.smoothstep(elevation, 0.07, 0.76),
      cloud = weather ? 0.47 : 1;
    let center = t.world(r.me.s + 16, r.me.x);
    sun.position.set(60 * Math.cos(a), 80 * elevation, 35).add(center);
    if (alpine)
      sun.position.set(87 * Math.cos(a), 22 + 44 * elevation, 31).add(center);
    sun.target.position.copy(center);
    sun.color.set(0xfff8f1).lerp(new T.Color(0xff8b46), warmth);
    sun.intensity = day * cloud * (1.15 + elevation * 1.21);
    edge.intensity = 0.24 + 0.66 * (1 - day);
    hem.intensity = 0.36 + day * 0.82;
    scene.environmentIntensity =
      (settings.Reflections ? 1 : 0.22) * (0.39 + 0.52 * day);
    if (scene.environment) scene.environmentRotation.y = 0.6 + a * 0.35;
    let ambient = new T.Color(0x101a39).lerp(
      new T.Color(weather ? shades[weather] : 0xf7fcff),
      day,
    );
    if (!weather) ambient.lerp(new T.Color(0xff9462), warmth * day * 0.84);
    if (alpine) {
      sun.color.set(0xfff5dd).lerp(new T.Color(0xffad64), warmth);
      sun.intensity *= 1.36;
      hem.intensity *= 0.73;
    }
    sky.color.copy(ambient);
    night.visible = day < 0.3;
    night.position.copy(camera.position);
    scene.fog.color
      .set(0x12192d)
      .lerp(new T.Color(0xbad6e8), day)
      .lerp(
        new T.Color(weather ? 0x9faebf : 0xffbd86),
        weather ? 0.4 : day * warmth * 0.66,
      );
    scene.fog.near = weather === 4 ? 4 : weather ? 28 : 88;
    scene.fog.far =
      [1730, 720, 430, 225, 106, 244][weather] * (settings.Distance ? 1 : 0.68);
    if ([0, 4].includes(t.id) && day < 0.25)
      scene.fog.far = Math.min(420, scene.fog.far);
    if (alpine && !weather && day > 0.1) {
      scene.fog.near = 52;
      scene.fog.far = settings.Distance ? 610 : 405;
      scene.fog.color.lerp(new T.Color(0x7794a2), day * 0.53);
    }
    if (t.id === 7) scene.fog.far = Math.min(scene.fog.far, q < 2 ? 142 : 275);
    scene.userData.sunMist?.(sun, day, weather);
    scene.userData.shade?.(day, cloud, a, r.me.s);
    panorama?.(scene, sun, day, weather, warmth);
    lamps.color.set(day < 0.55 ? 0xffefd0 : 0x79858b);
    windows.forEach((m) => m.color.setScalar(0.59 + (1 - day) * 0.68));
    const distance = Math.min(
      scene.fog.far,
      [165, 245, 355, 475, 630][q] * (settings.Distance ? 1 : 0.68),
    );
    for (const chunk of scene.userData.clusters || []) {
      const tree = chunk.userData.treeBand;
      if (tree) {
        const range = tree.center.distanceTo(camera.position);
        const full = tree.hasFull && q >= 2 && range < [0, 0, 32, 38, 45][q];
        const phase = full ? 0 : range < [42, 48, 58, 70, 84][q] ? 1 : 2;
        chunk.visible = range < distance && phase === tree.phase;
        continue;
      }
      const { center, radius } = chunk.boundingSphere;
      const d = center.distanceTo(camera.position) - radius;
      const near = d < [25, 38, 59, 90, 120][q];
      chunk.visible =
        d < distance &&
        (!chunk.userData.lod || chunk.userData.lod === (near ? 1 : 2));
    }
    if (scene.userData.wind) scene.userData.wind.value = r.clock * 1.75;
    if (particles) {
      particles.position.copy(camera.position);
      let attr = particles.geometry.attributes.position,
        arr = attr.array;
      for (let i = 0; i < arr.length; i += rain ? 6 : 3) {
        arr[i + 1] -= dt * (rain ? 25 : 2.8);
        if (arr[i + 1] < -9) arr[i + 1] += 25;
        if (rain) {
          arr[i + 3] = arr[i] + 0.044;
          arr[i + 4] = arr[i + 1] - 0.61;
          arr[i + 5] = arr[i + 2] - 0.036;
        } else arr[i] += dt * 0.34 * Math.sin(i + r.clock);
      }
      attr.needsUpdate = true;
    }
    return day < 0.42 || rain || weather === 4;
  };
}
