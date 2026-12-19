import * as T from "three";
import { car } from "./car.js";
import { art, detailWheelModel, fleetModels } from "./assets.js";
import { scenicCourse, installCrossings } from "./scenic.js";
import { valleyScene } from "./valley-scene.js";
import { environment } from "./world.js";
import { roadVehicleProbe, vehicleStudio } from "./vehicle-materials.js";
import { mix, clamp } from "./track.js";
import { tireSmoke } from "./smoke.js";
const canvas = document.querySelector("canvas");
let renderer = new T.WebGLRenderer({
    canvas,
    antialias: navigator.hardwareConcurrency > 4,
    powerPreference: "high-performance",
  }),
  cam = new T.PerspectiveCamera(36, 1, 0.045, 2500),
  room,
  vehicle,
  models = [],
  world,
  fx;
export const lens = {
  angle: 0,
  height: 2.1,
  zoom: 6,
  fov: 48,
  back: false,
  filter: "none",
};
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.type = T.PCFShadowMap;
let showroomKey;
let angle = 0.736,
  zoom = 1,
  drag,
  clock = 0,
  view = 0,
  last = 0;
let ghost,
  cursor = 0,
  prior = 0,
  camDist = 0,
  camHigh = 0,
  camLag = 0;
let look = new T.Vector3();
function release(o) {
  let mats = new Set(),
    gs = new Set();
  o.traverse((x) => {
    x.shadow?.dispose();
    if (x.isInstancedMesh) x.dispose();
    if (x.geometry) gs.add(x.geometry);
    if (x.material) mats.add(x.material);
  });
  gs.forEach((g) => g.dispose());
  mats.forEach((m) => {
    if (!m.map?.userData.shared) m.map?.dispose();
    if (!m.normalMap?.userData.shared) m.normalMap?.dispose();
    m.dispose();
  });
  o.removeFromParent();
}
let studioActive;
export function resize(s) {
  studioActive = !world;
  const base = Math.min(
    devicePixelRatio,
    [0.52, 0.73, 1, 1.32, 1.8][s.Quality],
  );
  const ratio =
    studioActive && s.Quality >= 2
      ? Math.max(
          base,
          Math.min(1.6, Math.sqrt(2380000 / (innerWidth * innerHeight))),
        )
      : base;
  renderer.setPixelRatio((ratio * s.Scale) / 100);
  renderer.setSize(innerWidth, innerHeight, false);
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
}
export function showroom(i, p) {
  room ??= vehicleStudio(art.studio);
  const available = [...fleetModels(i), detailWheelModel(i)].map(
    (key) => !!art[key],
  );
  let key =
    i +
    JSON.stringify(p.styles[i]) +
    available.join("-") +
    (p.settings.Quality < 2);
  if (showroomKey === key) return;
  showroomKey = key;
  if (vehicle) release(vehicle.root);
  vehicle = car(i, p.styles[i], false, p.settings.Quality < 2);
  for (const lamp of vehicle.lamps) lamp.sprite.visible = false;
  if (import.meta.env.DEV) window.vxGarageModel = vehicle.root;
  room.add(vehicle.root);
}
export function resetOrbit() {
  angle = 0.736;
  zoom = 1;
}
export function rotate(d) {
  angle += d;
}
canvas.onpointerdown = (e) => {
  drag = e.clientX;
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (drag != null) {
    lens.angle -= (e.clientX - drag) * 0.009;
    angle -= (e.clientX - drag) * 0.009;
    drag = e.clientX;
  }
};
canvas.onlostpointercapture = () => (drag = null);
canvas.onwheel = (e) => (zoom = clamp(zoom + e.deltaY * 0.0006, 0.65, 1.36));
export const perspective = () => view;
export function camera() {
  view = (view + 1) % 5;
  last = 0;
  canvas.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 230 });
  return ["Chase", "Close chase", "Hood", "Driver", "Orbit"][view];
}
export function clearRace() {
  if (world) {
    world.dispose?.();
    renderer.shadowMap.enabled = false;
    release(world.scene);
    world = null;
    models = [];
    fx = null;
    ghost = null;
  }
}
export function grid(r, p) {
  clearRace();
  world = r.open
    ? valleyScene(r, p.settings)
    : r.track === 7
      ? scenicCourse(r, p)
      : environment(r.t, p.settings, r.options);
  if (r.mode === 3) installCrossings(world, r, p.settings);
  lens.back = false;
  view = 0;
  renderer.shadowMap.enabled = p.settings.Shadows && p.settings.Quality > 1;
  last = 0;
  cam.far = 3000;

  const roadProbe = p.settings.Reflections
    ? roadVehicleProbe(r.t.id, r.options, art.conifers)
    : null;
  models = r.all.map((c, i) => {
    let m = car(
      c.id,
      i
        ? {
            paint: [15, 1, 3, 11, 5, 9, 2, 12, 6, 8][i - 1],
            wing: i % 2,
            stripe: c.elite ? 1 : 0,
            elite: c.elite,
            number: i,
          }
        : p.styles[c.id],
      !!i,
      p.settings.Quality < 2,
    );
    if (roadProbe) {
      const reflectors = new Set();
      m.root.traverse((o) => {
        if (o.material?.isMeshStandardMaterial) reflectors.add(o.material);
      });
      for (const m of reflectors) {
        m.envMap = roadProbe;
        m.envMapIntensity *= 0.92;
      }
    }
    world.scene.add(m.root);
    return m;
  });
  if (import.meta.env.DEV) window.vxRaceModels = models.map((m) => m.root);
  ghost = null;
  if (r.ghost?.length) {
    ghost = car(r.me.id, p.styles[r.me.id]).root;
    let material = new T.MeshBasicMaterial({
      color: 0x00dbff,
      transparent: true,
      opacity: 0.136,
      depthWrite: false,
    });
    ghost.traverse((o) => {
      if (o.isSprite || o.material?.transparent) o.visible = false;
      else if (o.isMesh) o.material = material;
    });
    world.scene.add(ghost);
  }
  prior = 0;
  cursor = 0;
  let marks = new T.InstancedMesh(
    new T.PlaneGeometry(0.21, 1),
    new T.MeshBasicMaterial({
      color: 0x090b0f,
      transparent: true,
      opacity: 0.66,
    }),
    220,
  );
  marks.frustumCulled = false;
  marks.count = 0;
  world.scene.add(marks);
  world.marks = marks;
  fx = tireSmoke(world.scene);
}
export function draw(dt, page, p, r, lights) {
  if (studioActive !== !world) resize(p.settings);
  clock += dt;
  let mobile = cam.aspect < 1.08,
    garage = page === "Garage";
  if (!world) {
    cam.far = 2500;
    let a = angle + 0.095 * Math.sin(clock * 0.21),
      dist =
        (mobile ? 7.45 : Math.min(9.85, Math.max(6.85, 11.55 / cam.aspect))) *
        Math.min(mobile ? 1.32 : 1.17, zoom) *
        (vehicle?.root.userData.carId >= 26 ? 1.22 : 1);
    cam.fov = mobile
      ? Math.max(36, (2 * Math.atan(0.377 / cam.aspect) * 180) / Math.PI)
      : garage
        ? 42
        : 36;
    cam.position.set(
      Math.sin(a) * dist,
      1.74 + 0.13 * Math.cos(clock * 0.35),
      Math.cos(a) * dist,
    );
    cam.lookAt(0, 0.76, 0);
    cam.setViewOffset(
      innerWidth,
      innerHeight,
      mobile ? 0 : -innerWidth * (garage ? 0.19 : 0.155),
      -innerHeight * (mobile ? (garage ? -0.18 : -0.058) : 0.048),
      innerWidth,
      innerHeight,
    );
    renderer.render(room, cam);
    if (import.meta.env.DEV)
      window.vxGarageProbe = { camera: cam, room, renderer };
    return;
  }
  cam.clearViewOffset();
  let t = r.t,
    me = r.me;
  if (ghost) {
    let index = r.clock * 10,
      n = Math.floor(index),
      a = r.ghost[n],
      b = r.ghost[n + 1];
    ghost.visible = !!b && !!a && Math.abs(a[0] - me.s) > 3;
    if (ghost.visible) {
      let s = mix(a[0], b[0], index - n);
      ghost.position.copy(t.world(s, mix(a[1], b[1], index - n), 0.065));
      ghost.rotation.set(-t.at(s).slope, t.at(s).a - a[2], 0, "YXZ");
    }
  }
  let view = page === "Replay" ? 0 : perspective(),
    photo = page === "Photo",
    orbit = photo || r.angle === 2 || view === 4 || lens.back;
  lights = lights ?? world.auto ?? false;
  models.forEach(
    (
      { root, body, wheels, led, tail, beam, lamps, shadow, reverse, wing },
      i,
    ) => {
      let c = r.all[i],
        at = t.at(c.s);
      root.visible = !i
        ? orbit || view !== 3
        : !c.finish &&
          Math.abs(c.s - me.s) < (p.settings.Quality ? 210 : 110) &&
          !(c.s < me.s && c.s > me.s - 10 && Math.abs(c.x - me.x) < 1.8);
      if (!root.visible) return;
      for (let { sprite, back } of lamps) {
        sprite.visible =
          (back && (world.auto || c.brake)) || (!back && !i && lights);
        sprite.material.opacity = back ? (c.brake ? 0.58 : 0.26) : 0.35;
        sprite.material.opacity = back ? (c.brake ? 0.96 : 0.44) : 0.68;
      }
      shadow.position.x = -0.16 - Math.sin(at.a) * 0.17;
      root.position.copy(t.world(c.s, c.x, 0.028));
      reverse.color.setHex(c.v < -0.1 ? 0xffffff : 0x242633);
      wing.rotation.x = c.brake ? 0.16 : 0;
      root.rotation.set(
        -at.slope,
        at.a - c.slide - Math.atan2(c.side, Math.abs(c.v) + 12),
        -t.bank(c.s),
        "YXZ",
      );
      body.rotation.set(-c.pitch, 0, c.tilt);
      body.position.y = c.heave;
      wheels.forEach(({ pivot, o, f, r, s }) => {
        pivot.position.y = r + Math.min(0.026, Math.abs(c.heave));
        pivot.rotation.y = f > 0 ? -c.steer * 0.38 : 0;
        o.rotation.x = c.wheel;
      });
      led.color.setHex(i || lights ? 0xffffff : 0x58718e);
      tail.color.setHex(c.brake ? 0xff6474 : 0xd60012);
      beam.visible = !!(lights && !i);
    },
  );
  let speed = Math.max(0, me.v) / 90;
  let dist = [7.65, 5.72, -0.84, -0.16][Math.min(view, 3)],
    height = [3.28, 1.96, 1.13, 1.17][Math.min(view, 3)];
  if (view < 2) height += Math.max(0, me.spec.height - 1.3) * 0.92;
  else height = Math.max(height, me.spec.hood + 0.42);
  if (view === 2) dist = -me.spec.length * 0.295;
  if (view < 2 && me.spec.length > 4.9)
    dist += 1.4 * (me.spec.length - 4.9) + 0.52;
  if (orbit) {
    dist = 6;
    height = 2;
  }
  let ease = last ? Math.min(1, dt * 9) : 1;
  camDist = mix(camDist, dist, ease);
  camHigh = mix(camHigh, height, ease);
  camLag = mix(camLag, me.side * 0.047, ease);
  let goal = t.world(
    me.s - camDist,
    clamp(me.x - (view < 2 ? camLag : 0), -8.75, 8.75),
    camHigh + (me.boost && view < 2 ? 0.17 : 0),
  );
  let target = t.world(
    me.s + (view < 2 ? 10 : 26),
    clamp(me.x + me.side * 0.32, -8.5, 8.5),
    view < 2 ? 0.74 : 1,
  );
  if (orbit) {
    let a = photo
        ? lens.angle
        : lens.back
          ? Math.PI
          : lens.angle + clock * 0.27,
      d = photo ? lens.zoom : Math.max(6.5, me.spec.length * 1.38);
    target = t.world(me.s, me.x, me.spec.height * 0.54);
    goal = t.world(
      me.s - Math.cos(a) * d,
      clamp(me.x + Math.sin(a) * d, -9.1, 9.1),
      photo ? lens.height : 2.32,
    );
  }
  if (r.angle === 1) {
    goal = t.world(Math.floor(me.s / 68) * 68 + 53, 8.8, 1.44);
    target = t.world(me.s, me.x, 0.74);
  }
  if (r.open && view !== 3) r.shortenCamera(goal, target);
  let smooth = last ? 1 - Math.exp(-dt * p.settings.Camera * 0.12) : 1;
  // Smooth the look direction independently of forward motion and frame rate.
  if (last && dt) look.add(goal.clone().sub(cam.position));
  cam.position.copy(goal);
  look.lerp(target, dt ? Math.max(smooth, view >= 2 ? 0.65 : 0.25) : 0);
  if (p.settings.Shake && r.impact > 0)
    cam.position.y += Math.sin(clock * 77) * r.impact * 0.22;
  if (orbit || r.angle === 1 || !dt) look.copy(target);
  cam.lookAt(look);
  cam.fov = mix(
    cam.fov,
    (mobile ? Math.max(0, 1 - cam.aspect) * 42 : 0) +
      [55, 61, 69, 76, 46][view] +
      speed * 9 +
      (me.boost ? 10 : 0),
    last ? Math.min(1, dt * 5) : 1,
  );
  if (photo) cam.fov = lens.fov;
  if (r.angle === 1)
    cam.fov = 18 + 35 * Math.exp(-goal.distanceTo(target) / 15);
  cam.setViewOffset(
    innerWidth,
    innerHeight,
    0,
    p.settings.Touch || matchMedia("(pointer:coarse)").matches
      ? innerHeight * 0.081
      : 0,
    innerWidth,
    innerHeight,
  );
  cam.updateProjectionMatrix();
  last = 1;
  world.dome.position.copy(cam.position);
  if (r.drifting && me.s - prior > 0.34) {
    let len = Math.min(me.s - prior, 5),
      a = t.at(me.s - 1.6),
      o = new T.Object3D();
    for (let side of [-1, 1]) {
      o.position.copy(t.world(me.s - 1.4 - len / 2, me.x + side * 0.91, 0.059));
      o.rotation.set(
        -Math.PI / 2 - a.slope,
        a.a - Math.atan2(me.side, me.v),
        -t.bank(me.s),
        "YXZ",
      );
      o.scale.y = len + 0.24;
      o.updateMatrix();
      world.marks.setMatrixAt(cursor++ % 220, o.matrix);
    }
    world.marks.count = Math.min(cursor, 220);
    world.marks.instanceMatrix.needsUpdate = true;
    prior = me.s;
  }
  if (!r.drifting) prior = me.s;
  world.auto = world.update(cam, r, dt, models[0]);
  if (import.meta.env.DEV) {
    window.vxWildlifeCamera = {
      camera: cam,
      renderer,
      scene: world.scene,
      race: r,
      view,
    };
  }
  fx(dt, p.settings, r, models[0], cam);
  renderer.render(world.scene, cam);
}
export const memory = () => ({
  ...renderer.info.memory,
  calls: renderer.info.render.calls,
});

export function capture() {
  let c = document.createElement("canvas");
  c.width = canvas.width;
  c.height = canvas.height;
  let ctx = c.getContext("2d");
  ctx.filter = lens.filter;
  ctx.drawImage(canvas, 0, 0);
  let a = document.createElement("a");
  a.href = c.toDataURL("image/jpeg", 0.97);
  a.download = "Velocity-X.jpg";
  a.click();
}
