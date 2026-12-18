import * as T from "three";

// Work on the live player's geometry only. Cached GLBs also feed the garage and AI.
export function wreckEffects(model, scene) {
  const { root, body, wheels } = model,
    panels = [];
  body.traverse((m) => {
    if (!m.isMesh || !m.geometry.attributes.position) return;
    const pos = m.geometry.attributes.position;
    panels.push({
      m,
      pos,
      base: pos.array.slice(),
      mirror: /mirror/i.test(m.material.name),
    });
  });
  const scratches = new T.LineSegments(
    new T.BufferGeometry(),
    new T.LineBasicMaterial({ color: 0xd7dce0 }),
  );
  body.add(scratches);
  scratches.frustumCulled = false;
  scratches.visible = false;
  let lines = [],
    count = 0,
    epoch,
    loose;
  function dent(d, p) {
    const side = Math.abs(d.x) / p.width > Math.abs(d.z) / p.length;
    const axis = side ? "x" : "z",
      sign = Math.sign(d[axis]) || 1;
    const edge = (side ? p.width : p.length) * 0.5;
    const target = T.MathUtils.clamp(
      side ? d.z : d.x,
      -edge * 0.87,
      edge * 0.87,
    );
    for (let { pos, base, mirror } of panels) {
      for (let j = 0; j < pos.count; j++) {
        const x = base[3 * j],
          y = base[3 * j + 1],
          z = base[3 * j + 2];
        const a = side ? x : z,
          b = side ? z : x;
        if (
          side &&
          sign * x > 0 &&
          (mirror || (x * sign > p.width * 0.5 && y > p.hood && z > -0.44))
        ) {
          pos.setX(j, x * 0.76);
          pos.setY(j, y - 0.28);
        }
        let distance = Math.hypot(
          (a - sign * edge) * 0.84,
          b - target,
          y - p.hood * 0.85,
        );
        if (distance < 1.14) {
          const depth =
            (1.14 - distance) ** 2 *
            d.power *
            (0.24 + 0.045 * Math.sin(y * 51 + b * 26));
          if (side) pos.setX(j, pos.getX(j) - sign * depth);
          else pos.setZ(j, pos.getZ(j) - sign * depth);
          pos.setY(j, pos.getY(j) + depth * Math.sin(b * 12) * 0.22);
        }
      }
      pos.needsUpdate = true;
    }
    // Project gouges and radial glass fractures onto the deformed surface.
    root.updateMatrixWorld(true);
    const ray = new T.Raycaster(),
      meshes = panels.map((q) => q.m);
    const project = (u, y) => {
      const point = body.localToWorld(
        new T.Vector3(
          side ? sign * (edge + 1) : u,
          y,
          side ? u : sign * (edge + 1),
        ),
      );
      const dir = new T.Vector3(
        side ? -sign : 0,
        0,
        side ? 0 : -sign,
      ).transformDirection(body.matrixWorld);
      ray.set(point, dir);
      const hit = ray.intersectObjects(meshes, false)[0];
      if (!hit) return;
      return body.worldToLocal(hit.point.addScaledVector(dir, -0.012));
    };
    for (let j = 0; j < 10; j++) {
      let prev;
      for (let k = 0; k <= 6; k++) {
        const a = j * 2.4,
          t = k / 6;
        const point =
          j < 4
            ? project(
                target + (t - 0.5) * 0.86,
                p.hood * (0.63 + 0.064 * j) +
                  t * 0.083 +
                  0.009 * Math.sin(k * 4),
              )
            : project(
                0.12 + Math.cos(a) * t * 0.27,
                p.hood + (p.height - p.hood) * 0.45 + Math.sin(a) * t * 0.18,
              );
        if (prev && point && point.distanceTo(prev) < 0.34)
          lines.push(prev, point);
        prev = point;
      }
    }
    scratches.geometry.dispose();
    scratches.geometry = new T.BufferGeometry().setFromPoints(lines);
    scratches.visible = lines.length > 0;
  }
  const map = glowMap(),
    particles = Array.from({ length: 42 }, (_, i) => {
      const smoke = i > 24;
      const sp = new T.Sprite(
        new T.SpriteMaterial({
          map,
          transparent: true,
          depthWrite: false,
          blending: smoke ? T.NormalBlending : T.AdditiveBlending,
          color: smoke ? 0x222228 : i % 3 ? 0xff5211 : 0xffdb53,
        }),
      );
      root.add(sp);
      return sp;
    });
  const light = new T.PointLight(0xff5f12, 0, 11);
  root.add(light);
  return (r) => {
    const p = r.me.spec;
    if (epoch !== r.epoch) {
      epoch = r.epoch;
      count = 0;
      lines = [];
      scratches.visible = false;
      loose?.removeFromParent();
      loose = null;
      for (let { pos, base } of panels) {
        pos.array.set(base);
        pos.needsUpdate = true;
      }
      for (let { pivot } of wheels) pivot.visible = true;
    }
    while (count < r.damage.length) dent(r.damage[count++], p);
    if (r.lost) {
      const a = r.lost,
        t = r.clock - a.time;
      if (!loose) {
        const wheel = wheels.find((w) => w.f === a.f && w.s === a.s);
        loose = wheel.pivot.clone();
        scene.add(loose);
        wheel.pivot.visible = false;
      }
      const d = Math.min(t, 3),
        u = a.s * (p.width / 2 + d * 1.8),
        v = (a.f * p.wheelbase) / 2 + d * a.v * 0.55;
      loose.position.set(
        a.x + u * Math.cos(a.heading) + v * Math.sin(a.heading),
        p.radius + Math.abs(Math.sin(t * 7)) * Math.exp(-t),
        a.z - u * Math.sin(a.heading) + v * Math.cos(a.heading),
      );
      loose.rotation.set(d * 7, a.heading, 0, "YXZ");
    }
    const blast = !r.hp;
    light.position.set(0, p.hood + 1, p.length * 0.3);
    light.intensity = blast
      ? 250 * Math.exp(-r.dead * 4)
      : r.hp === 1
        ? 19 + 6 * Math.sin(r.clock * 21)
        : 0;
    particles.forEach((sp, i) => {
      const smoke = i > 24,
        active = r.hp <= 1 || (smoke && r.hp < 28);
      sp.visible = active;
      if (!active) return;
      const t = (r.clock * (smoke ? 0.59 : 1.55) + i * 0.387) % 1;
      const burst = blast ? Math.min(1, r.dead * 2) : 0;
      const spread = (blast ? burst * 3.5 : 0) + 0.38 + t * 0.42;
      sp.position.set(
        Math.sin(i * 31) * spread,
        p.hood + t * (smoke ? 4 : 1.46) + burst * (1 + (i % 4)),
        p.length * 0.3 + Math.cos(i * 31) * spread,
      );
      sp.material.opacity =
        (1 - t) *
        (smoke ? 0.42 : 0.95) *
        (blast ? Math.max(0, 1 - r.dead / (smoke ? 6 : 1.45)) : 1);
      sp.scale.setScalar((smoke ? 1 + t * 2 : 1.28 - t * 0.63) + burst * 3);
    });
  };
}

export function glowMap() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d"),
    grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "white");
  grad.addColorStop(0.5, "#666");
  grad.addColorStop(1, "black");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new T.CanvasTexture(c);
}
