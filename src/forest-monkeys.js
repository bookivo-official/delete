import * as T from "three";
const UP = new T.Vector3(0, 1, 0);
const TAU = Math.PI * 2;
function smooth(x) {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
}
function makeMonkey(scene, detail) {
  const g = new T.Group();
  g.name = "Canopy macaque";
  g.visible = false;
  scene.add(g);
  const fur = new T.MeshLambertMaterial({ color: 0x655247 });
  const shade = new T.MeshLambertMaterial({ color: 0x44352e });
  const pale = new T.MeshLambertMaterial({ color: 0xc28e77 });
  const face = new T.MeshLambertMaterial({ color: 0xa66d60 });
  const eye = new T.MeshBasicMaterial({ color: 0x181410 });
  const sphere = new T.SphereGeometry(1, detail ? 9 : 6, detail ? 6 : 4);
  const segment = new T.CylinderGeometry(1, 1, 1, detail ? 6 : 4, 1);
  const point = (m, x, y, z, sx, sy, sz, parent = g) => {
    const o = new T.Mesh(sphere, m);
    parent.add(o);
    o.position.set(x, y, z);
    o.scale.set(sx, sy, sz);
    return o;
  };
  const joint = (mat) => {
    const x = new T.Mesh(segment, mat);
    g.add(x);
    return x;
  };
  const body = point(fur, 0, 0.266, 0, 0.123, 0.138, 0.198);
  const chest = point(shade, 0, 0.279, 0.094, 0.104, 0.11, 0.1);
  const head = new T.Group();
  g.add(head);
  point(fur, 0, 0, 0, 0.096, 0.095, 0.093, head);
  point(face, 0, -0.012, 0.066, 0.065, 0.065, 0.052, head);
  point(pale, 0, -0.043, 0.1, 0.047, 0.027, 0.034, head);
  for (const side of [-1, 1]) {
    point(pale, 0.082 * side, 0.012, 0.004, 0.031, 0.036, 0.025, head);
    point(eye, 0.032 * side, 0.02, 0.108, 0.011, 0.01, 0.006, head);
  }
  const limbs = [];
  for (let i = 0; i < 4; i++)
    limbs.push([
      joint(fur),
      joint(shade),
      point(shade, 0, 0, 0, 0.036, 0.021, 0.051),
    ]);
  const tail = Array.from({ length: detail ? 6 : 4 }, () => joint(shade));
  const a = new T.Vector3(),
    b = new T.Vector3(),
    n = new T.Vector3();
  function link(o, ax, ay, az, bx, by, bz, w) {
    a.set(ax, ay, az);
    b.set(bx, by, bz);
    o.position.copy(a).lerp(b, 0.5);
    n.subVectors(b, a);
    const l = Math.max(0.001, n.length());
    o.scale.set(w, l, w);
    o.quaternion.setFromUnitVectors(UP, n.multiplyScalar(1 / l));
  }
  return {
    g,
    pose(u, active, clock) {
      const air = active ? Math.sin(Math.PI * u) : 0;
      // Before takeoff, crouch into the rear legs; reach forward in flight.
      const reach = active ? Math.sin(Math.PI * smooth(u) * 0.96) : 0;
      const crouch = active
        ? 0.025 * Math.sin(TAU * u)
        : 0.009 * Math.sin(3 * clock);
      body.position.y = 0.238 + air * 0.045 + crouch;
      body.rotation.x = -air * 0.35;
      chest.position.y = 0.267 + air * 0.045 + crouch;
      chest.position.z = 0.092 + reach * 0.035;
      head.position.set(0, 0.341 + air * 0.046 + crouch, 0.167 + reach * 0.055);
      head.rotation.y = active ? 0 : Math.sin(clock * 1.9) * 0.18;
      const gather = active ? Math.sin(Math.PI * u) ** 2 : 0;
      for (let i = 0; i < 4; i++) {
        const fore = i < 2,
          side = i % 2 ? 1 : -1,
          x = side * (fore ? 0.083 : 0.084);
        const sy = body.position.y - (fore ? 0.008 : 0.029),
          sz = fore ? 0.112 : -0.137;
        const fx = side * (fore ? 0.13 : 0.108),
          fy = 0.014 + air * (fore ? 0.122 : 0.15);
        const gait =
          0.038 * Math.sin(clock * 8 + i * Math.PI * 1.5) * (active ? air : 0);
        const fz = fore
          ? 0.181 + reach * 0.166 + gait
          : -0.161 - gather * 0.099 + gait;
        const my = sy * 0.52 + fy * 0.48 + (fore ? -0.016 : 0.023),
          mz = fore ? (sz + fz) * 0.51 - 0.011 : (sz + fz) * 0.49 - 0.09;
        link(limbs[i][0], x, sy, sz, x * 1.22, my, mz, fore ? 0.031 : 0.047);
        link(limbs[i][1], x * 1.22, my, mz, fx, fy, fz, fore ? 0.022 : 0.032);
        limbs[i][2].position.set(fx, fy, fz + 0.018);
      }
      const count = tail.length;
      let x = 0,
        y = body.position.y,
        z = -0.161;
      for (let i = 0; i < count; i++) {
        const q = (i + 1) / count,
          nx = Math.sin(q * 3.9 + clock * 3) * q * 0.09;
        const ny =
          body.position.y +
          Math.sin(q * 2.12) * (0.142 + air * 0.135) -
          q * 0.162;
        const nz = -0.163 - q * 0.58;
        link(tail[i], x, y, z, nx, ny, nz, 0.029 - q * 0.017);
        x = nx;
        y = ny;
        z = nz;
      }
    },
  };
}
export function createMonkeys(scene, stops, quality) {
  const valid = (stops || []).filter(
    ({ a, b }) =>
      a?.isVector3 &&
      b?.isVector3 &&
      [a.x, a.y, a.z, b.x, b.y, b.z].every(Number.isFinite) &&
      a.distanceTo(b) >= 2.9 &&
      a.distanceTo(b) <= 11.5,
  );
  if (!valid.length) return () => {};
  const cap = quality < 1 ? 1 : quality < 3 ? 2 : 3;
  const actors = Array.from({ length: Math.min(valid.length, cap) }, () =>
    makeMonkey(scene, quality >= 2),
  );
  const records = valid.map((p, i) => ({
    ...p,
    i,
    mid: p.a.clone().lerp(p.b, 0.5),
    length: p.a.distanceTo(p.b),
  }));
  const range = quality < 1 ? 32 : quality < 3 ? 51 : 74;
  let clock = 0,
    until = 0,
    near = [];
  return (camera, dt) => {
    if (!camera?.position) return;
    clock += Number.isFinite(dt) ? Math.min(0.2, Math.max(0, dt)) : 0;
    until -= Number.isFinite(dt) ? Math.min(0.2, Math.max(0, dt)) : 0;
    if (until <= 0) {
      until = 0.24;
      near = records
        .map((p) => [p, p.mid.distanceToSquared(camera.position)])
        .filter(([, d]) => d < range * range)
        .sort((a, b) => a[1] - b[1])
        .slice(0, cap)
        .map(([p]) => p);
    }
    for (let i = 0; i < actors.length; i++) {
      const actor = actors[i],
        p = near[i];
      actor.g.visible = !!p;
      if (!p) continue;
      // Seed staggered motion at each perch. Each jumper returns to its original
      // branch rather than teleporting off-camera or onto the road.
      const flight = 0.88 + p.length * 0.071,
        pause = 1.75 + (p.i % 4) * 0.29;
      const elapsed = (clock + p.i * 0.92 + 1.12) % (2 * (flight + pause));
      const back = elapsed >= flight + pause;
      const tick = elapsed % (flight + pause),
        jump = tick < flight;
      const u = jump ? tick / flight : 1;
      const start = back ? p.b : p.a,
        end = back ? p.a : p.b;
      const g = actor.g;
      g.position.copy(start).lerp(end, u);
      if (jump) g.position.y += 4 * u * (1 - u) * (0.36 + p.length * 0.09);
      const yaw = Math.atan2(end.x - start.x, end.z - start.z);
      g.rotation.set(
        0,
        yaw + (!jump ? Math.PI * smooth((tick - flight - 0.42) * 2.35) : 0),
        0,
      );
      actor.pose(u, jump, clock + p.i);
    }
  };
}

export function createFeaturedMonkey(scene, stop, q) {
  const actor = makeMonkey(scene, q >= 2);
  actor.g.name = "Roadside macaque";
  actor.g.scale.setScalar(1.48);
  const d = new T.Vector3().subVectors(stop.b, stop.a);
  let now = 0,
    elapsed = 0;
  return (s, dt) => {
    const step = Math.max(0, Math.min(0.15, dt || 0));
    now += step;
    const g = actor.g;
    g.visible = Number.isFinite(s) && s > stop.start - 46 && s < stop.end + 2;
    if (!g.visible) {
      elapsed = 0;
      return;
    }
    if (s > stop.start - 29 || elapsed > 0) elapsed += step;
    if (elapsed > 5.4 && s < stop.start - 12) elapsed = 0;
    const u = smooth((elapsed - 0.1) / 1.0);
    g.position.copy(stop.a).lerp(stop.b, u);
    g.position.y += 4 * u * (1 - u) * 0.87;
    g.rotation.y = Math.atan2(d.x, d.z);
    actor.pose(u, u > 0.01 && u < 0.995, now);
  };
}
