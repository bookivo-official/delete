import { Race } from "./race.js";
import { clamp } from "./track.js";
import { Vector3 } from "three";
import { valleyRoute } from "./valley-route.js";

export const roads = [-310, -140, 0, 140, 310],
  limit = 3400;
const dist = (x) => Math.min(...roads.map((a) => Math.abs(x - a)));
const cell = (x, z) => `${Math.floor(x / 32)},${Math.floor(z / 32)}`;
export class ValleyDrive extends Race {
  constructor(profile, options = {}) {
    super({ id: 2 }, 4, 1, 1, 0, profile, { ...options, Weather: 0, Time: 0 });
    this.open = true;
    this.trail = profile.styles[profile.car].preset === 2;
    this.t.at = () => ({ a: this.heading, slope: 0 });
    this.t.bank = () => 0;
    // Local tangent frame lets the existing cameras follow arbitrary headings.
    this.t.world = (s, x, y = 0) =>
      new Vector3(
        this.X +
          Math.sin(this.heading) * (s - this.me.s) -
          Math.cos(this.heading) * x,
        y,
        this.Z +
          Math.cos(this.heading) * (s - this.me.s) +
          Math.sin(this.heading) * x,
      );
    this.clock = 0;
    this.route = valleyRoute();
    this.routeCells = new Map();
    this.scenery = [];
    this.cells = new Map();
    this.people = [];
    this.monkeyStops = [];
    this.ponds = [];
    let seed = 245;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let s = 0; s < this.route.length; s += 10) {
      const point = this.route.at(s),
        key = cell(point.x, point.z);
      if (!this.routeCells.has(key)) this.routeCells.set(key, []);
      this.routeCells.get(key).push(point);
    }
    const put = (type, x, z, r, other = {}) => {
      if (type === "rock" && this.onRoute(x, z)) return;
      let o = { type, x, z, r, ...other };
      this.scenery.push(o);
      const key = cell(x, z);
      if (!this.cells.has(key)) this.cells.set(key, []);
      this.cells.get(key).push(o);
    };
    for (let x of roads)
      for (let z = -304; z < 266; z += 30) {
        if (dist(z) < 12) continue;
        for (let side of [-1, 1]) put("lamp", x + side * 7.5, z, 0.2, { side });
      }
    for (let x of [-140, 0, 140])
      for (let z of [-140, 0])
        for (let side of [-1, 1]) {
          for (let dz of [24, 56, 91, 119]) {
            const h = 6 + Math.floor(rand() * 6) * 3;
            put("building", x + side * 25, z + dz, 0, { w: 11, d: 10, h });
          }
          for (let j = 0; j < 4; j++)
            this.people.push({
              type: "person",
              x: x + side * 9.38,
              z: z + 17 + j * 32,
              r: 0.33,
              mid: z + 17 + j * 32,
              dir: j % 2 ? 1 : -1,
              phase: rand() * 6,
            });
        }
    for (let j = 0; j < 7900; j++) {
      let x = (rand() - 0.5) * 970,
        z = (rand() - 0.5) * 970;
      if (
        Math.min(dist(x), dist(z)) < 10 ||
        (Math.abs(x) < 185 && Math.abs(z) < 152)
      )
        continue;
      put("tree", x, z, 0.42, {
        kind: j % 8,
        h: 7 + rand() * 15,
        angle: rand() * 6.28,
      });
    }
    for (let x of [-140, 0, 140])
      for (let z of [-140, 0])
        for (let s of [-1, 1])
          for (let d of [40, 74, 105])
            put("tree", x + s * 11, z + d, 0.35, {
              kind: 4,
              h: 8,
              angle: rand() * 6,
            });
    for (let j = 0; j < 150; j++) {
      let x = rand() * 916 - 458,
        z = rand() * 916 - 458;
      if (
        Math.min(dist(x), dist(z)) > 15 &&
        (Math.abs(x) > 200 || Math.abs(z) > 180)
      )
        put("rock", x, z, 1 + rand() * 2);
    }
    const biomes = [
      [0, 1, 2, 3],
      [4, 5, 6, 7],
      [2, 3, 5, 7],
      [0, 4, 6, 7],
    ];
    const alongRoute = (s, offset, side) => {
      const point = this.route.at(s),
        tangent = this.route.tangent(s);
      return {
        x: point.x + tangent.z * offset * side,
        z: point.z - tangent.x * offset * side,
      };
    };
    for (let s = 18; s < this.route.length; s += 11) {
      const biome = Math.floor((s / this.route.length) * biomes.length);
      for (const side of [-1, 1]) {
        const point = alongRoute(s, 12 + rand() * 21, side);
        put("tree", point.x, point.z, 0.42, {
          kind: biomes[biome][Math.floor(rand() * biomes[biome].length)],
          h: 8 + rand() * 15,
          angle: rand() * 6.28,
        });
      }
    }
    // Stagger the second stand behind the foreground trees.
    for (let s = 6; s < this.route.length; s += 5.7) {
      const kinds = biomes[Math.floor((4 * s) / this.route.length)];
      for (const side of [-1, 1]) {
        const point = alongRoute(s, 21 + rand() * 37, side);
        put("tree", point.x, point.z, 0.43, {
          kind: kinds[Math.floor(rand() * 4)],
          h: 13 + rand() * 19,
          angle: rand() * 6.28,
        });
      }
    }
    for (let s = 135; s < this.route.length; s += 315) {
      const side = Math.floor(s / 315) % 2 ? 1 : -1,
        first = alongRoute(s, 10, side),
        second = alongRoute(s + 3, 10, -side),
        heightA = 9 + rand() * 4,
        heightB = 9 + rand() * 4;
      put("tree", first.x, first.z, 0.42, {
        kind: 2,
        h: heightA,
        angle: rand() * 6.28,
      });
      put("tree", second.x, second.z, 0.42, {
        kind: 2,
        h: heightB,
        angle: rand() * 6.28,
      });
      this.monkeyStops.push({
        id: this.monkeyStops.length,
        a: new Vector3(first.x, heightA * 0.72, first.z),
        b: new Vector3(second.x, heightB * 0.72, second.z),
      });
    }
    let hazard = 0;
    for (let s = 420; s < this.route.length; s += 890 + rand() * 380) {
      const point = alongRoute(s, 2.65, hazard % 2 ? -1 : 1),
        tangent = this.route.tangent(s);
      put(hazard++ % 2 ? "fallen" : "log", point.x, point.z, 0.52, {
        angle:
          Math.atan2(tangent.x, tangent.z) + Math.PI / 2 + (rand() - 0.5) * 0.3,
        length: hazard % 2 ? 4.4 : 8.4,
      });
    }
    for (let s = 720; s < this.route.length; s += 1980) {
      const side = Math.floor(s / 1980) % 2 ? 1 : -1,
        point = alongRoute(s, 31, side);
      put("heroTree", point.x, point.z, 1.1, {
        angle: Math.atan2(this.route.tangent(s).x, this.route.tangent(s).z),
      });
    }
    for (const center of [1900, 5630, 9360, 13100]) {
      const s = center + (rand() - 0.5) * 260,
        point = alongRoute(s, 65 + rand() * 45, rand() < 0.5 ? -1 : 1);
      for (let j = 0; j < 20; j++) {
        const angle = rand() * Math.PI * 2,
          radius = 30 + rand() * 100;
        put(
          "rock",
          point.x + Math.cos(angle) * radius,
          point.z + Math.sin(angle) * radius,
          1 + rand() * 3,
        );
      }
    }
    for (let s = 330; s < this.route.length; s += 1110) {
      const side = Math.floor(s / 1110) % 2 ? 1 : -1,
        pond = alongRoute(s, 115 + rand() * 35, side);
      this.ponds.push({ x: pond.x, z: pond.z, r: 36 + rand() * 18 });
    }
    this.buildings = this.scenery.filter((o) => o.type === "building");
    this.reset();
  }
  reset() {
    Object.assign(this, {
      X: -3,
      Z: -111,
      heading: 0,
      hp: 100,
      burn: 0,
      damage: [],
      lost: null,
      impact: 0,
      ttl: 0,
      dead: 0,
      cooldown: 0,
      sound: null,
      epoch: (this.epoch || 0) + 1,
    });
    Object.assign(this.me, {
      x: 0,
      s: 0,
      steer: 0,
      v: 0,
      side: 0,
      slide: 0,
      boost: false,
      gear: 1,
      nitro: this.me.spec.n,
      wheel: 0,
      tilt: 0,
      heave: 0,
      pitch: 0,
    });
  }
  // Clip the chase arm against solid buildings when backing up or orbiting.
  shortenCamera(goal, target) {
    const end = goal.clone();
    for (let j = 1; j < 12; j++) {
      const x = this.X + ((end.x - this.X) * j) / 11,
        z = this.Z + ((end.z - this.Z) * j) / 11;
      if (
        this.buildings.some(
          (o) =>
            Math.abs(x - o.x) < o.w + 0.35 && Math.abs(z - o.z) < o.d + 0.35,
        )
      ) {
        goal.x = this.X + ((end.x - this.X) * (j - 1)) / 11;
        goal.z = this.Z + ((end.z - this.Z) * (j - 1)) / 11;
        goal.y += 1.7;
        target.y = Math.min(target.y, 1.1);
        return;
      }
    }
  }
  get zone() {
    return this.Z > 320 || Math.abs(this.X) > 325 || this.Z < -320
      ? "Wildwood"
      : Math.abs(this.X) < 190 && Math.abs(this.Z) < 155
        ? "Pine Valley"
        : "Forest belt";
  }
  onRoute(x, z) {
    if (Math.abs(x) < 6.7 && z < -480 && z > this.route.at(0).z) return true;
    const gx = Math.floor(x / 32),
      gz = Math.floor(z / 32);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const samples = this.routeCells.get(`${gx + a},${gz + b}`);
        if (
          samples?.some(
            (point) => (x - point.x) ** 2 + (z - point.z) ** 2 < 12 ** 2,
          )
        )
          return true;
      }
    return false;
  }
  hitObject(o, localX, localZ) {
    const c = this.me,
      v = Math.abs(c.v);
    if (v < 1.4 || this.hp <= 1 || this.cooldown > 0) return;
    const fragile = ["lamp", "tree", "heroTree", "person"].includes(o.type);
    if (fragile) {
      o.fell = this.clock;
      o.angle = this.heading + (c.v < 0 ? Math.PI : 0);
    }
    const factor = {
      person: 0.12,
      lamp: 0.47,
      tree: 0.75,
      heroTree: 0.75,
      log: 0.75,
      fallen: 0.75,
      building: 1,
      rock: 1,
      edge: 0.84,
    }[o.type];
    const amount = Math.ceil(
      ((2 + v * 0.52 + v * v * 0.006) * factor * 2400) / c.spec.m,
    );
    const before = this.hp;
    this.hp = Math.max(1, this.hp - amount);
    this.impact = Math.min(1, v / 31);
    this.hits++;
    this.cooldown = 0.24;
    this.sound =
      o.type === "heroTree" ? "tree" : o.type === "fallen" ? "log" : o.type;
    this.damage.push({
      x: localX,
      z: localZ,
      power: Math.min(1, 0.24 + v / 38),
    });
    c.v *= fragile ? (o.type === "person" ? 0.86 : 0.46) : -0.23;
    if (this.hp < 10 && !this.lost) {
      this.lost = {
        time: this.clock,
        x: this.X,
        z: this.Z,
        heading: this.heading,
        s: localX < 0 ? -1 : 1,
        f: localZ < 0 ? -1 : 1,
        v: c.v,
      };
    }
    if (this.hp === 1) {
      this.burn = 3;
      this.sound = "fire";
    }
    this.say(
      this.burn
        ? "Engine fire"
        : this.lost
          ? "Wheel lost"
          : o.type === "person"
            ? "Pedestrian down"
            : o.type === "tree" || o.type === "heroTree"
              ? "Tree down"
              : o.type === "log" || o.type === "fallen"
                ? "Fallen log • Impact −" + (before - this.hp) + "%"
                : "Impact −" + (before - this.hp) + "%",
    );
  }
  step(dt, input) {
    this.clock += dt;
    this.ttl -= dt;
    this.cooldown -= dt;
    this.impact = Math.max(0, this.impact - 2 * dt);
    const c = this.me,
      p = c.spec;
    for (let o of this.people) {
      if (o.fell) {
        if (this.clock - o.fell > 7) o.fell = null;
        else continue;
      }
      if (Math.abs(o.z - o.mid) > 13) o.dir = Math.sign(o.mid - o.z);
      o.z += dt * o.dir * 1.27;
      o.phase += dt * 6;
    }
    if (!this.hp) {
      this.dead += dt;
      return;
    }
    if (this.burn > 0 && (this.burn -= dt) <= 0) {
      this.hp = 0;
      this.impact = 1;
      c.boost = false;
      c.v = 0;
      c.rpm = 0;
      this.sound = "blast";
      return;
    }
    const cityRoad =
      Math.abs(this.X) <= 480 &&
      Math.abs(this.Z) <= 480 &&
      Math.min(dist(this.X), dist(this.Z)) <= 6.6;
    c.dirt = !cityRoad && !this.onRoute(this.X, this.Z);
    const grip = (c.dirt ? (this.trail ? 0.97 : p.rough) : 1) * p.g;
    const speed = Math.abs(c.v),
      previous = c.v;
    c.steer += ((input.steer || 0) - c.steer) * Math.min(1, dt * 8);
    c.boost = !!(input.boost && input.gas && c.nitro > 0 && !this.lost);
    c.nitro = clamp(
      c.nitro + dt * (c.boost ? -1 : input.boost ? 0 : 0.19),
      0,
      p.n,
    );
    c.brake = !!(input.brake || input.hand);
    let drive = input.brake
      ? c.v > 0
        ? -p.b
        : -6
      : input.gas
        ? c.v < 0
          ? p.b
          : p.a * (c.boost ? 1.52 : 1)
        : 0;
    const max =
      p.max *
      (this.lost ? 0.29 : 1) *
      (c.dirt ? (this.trail ? 0.87 : 0.63) : 1) *
      (c.boost ? 1.22 : 1);
    c.v += dt * drive * grip;
    c.v -=
      Math.sign(c.v) *
      Math.min(
        Math.abs(c.v),
        dt *
          ((input.hand ? 12 : 0) +
            (drive ? 0 : 1.9) +
            0.35 +
            p.a * (speed / max) ** 2 +
            (this.lost ? 2 : 0)),
      );
    c.v = Math.max(-13, c.v);
    this.heading -=
      ((c.steer + (this.lost ? 0.095 * this.lost.s : 0)) *
        clamp(c.v * 0.11, -1, 1) *
        dt *
        1.62 *
        p.h *
        grip *
        (input.hand ? 1.34 : 1)) /
      (1 + speed * 0.024);
    c.slide +=
      ((input.hand ? 0.5 : 0.056) * c.steer * Math.min(1, speed / 12) -
        c.slide) *
      dt *
      5;
    this.drifting = !!(input.hand && speed > 7);
    c.wheel += (c.v * dt) / p.radius;
    c.s += c.v * dt;
    c.gear = Math.min(p.gears, 1 + Math.floor((speed / p.max) * p.gears));
    c.rpm = clamp(
      (speed / (p.max * p.ratios[c.gear - 1])) * p.redline,
      910,
      p.redline,
    );
    c.tilt =
      c.steer * 0.04 * Math.min(1, speed / 24) +
      (this.lost ? -0.122 * this.lost.s : 0);
    c.pitch = (c.v - previous) * 0.22 + (this.lost ? -0.065 * this.lost.f : 0);
    c.heave = this.lost ? -0.117 : 0;
    const ox = this.X,
      oz = this.Z,
      si = Math.sin(this.heading),
      co = Math.cos(this.heading);
    this.X += Math.sin(this.heading + c.slide) * c.v * dt;
    this.Z += Math.cos(this.heading + c.slide) * c.v * dt;
    const collide = (o) => {
      if (o.fell) return;
      let dx = o.x - this.X,
        dz = o.z - this.Z;
      let x, z;
      if (o.type === "log" || o.type === "fallen") {
        ((x = dx * co - dz * si), (z = dx * si + dz * co));
        const relative = o.angle - this.heading,
          along = x * Math.sin(relative) + z * Math.cos(relative),
          across = x * Math.cos(relative) - z * Math.sin(relative),
          halfLength =
            (Math.abs(Math.sin(relative)) * p.width +
              Math.abs(Math.cos(relative)) * p.length) /
            2,
          halfWidth =
            (Math.abs(Math.cos(relative)) * p.width +
              Math.abs(Math.sin(relative)) * p.length) /
            2;
        if (
          Math.abs(along) > o.length / 2 + halfLength ||
          Math.abs(across) > o.r + halfWidth
        )
          return;
      } else {
        if (o.w) {
          dx -= clamp(dx, -o.w, o.w);
          dz -= clamp(dz, -o.d, o.d);
        }
        ((x = dx * co - dz * si), (z = dx * si + dz * co));
        if (
          Math.abs(x) > p.width * 0.5 + o.r ||
          Math.abs(z) > p.length * 0.5 + o.r
        )
          return;
      }
      this.hitObject(o, x, z);
      if (
        !o.fell &&
        Math.hypot(this.X - o.x, this.Z - o.z) < Math.hypot(ox - o.x, oz - o.z)
      ) {
        this.X = ox;
        this.Z = oz;
        if (Math.sign(c.v) === Math.sign(previous)) c.v = 0;
      }
    };
    const gridX = Math.floor(this.X / 32),
      gridZ = Math.floor(this.Z / 32);
    for (let a = -1; a <= 1; a++)
      for (let b = -1; b <= 1; b++) {
        const group = this.cells.get(`${gridX + a},${gridZ + b}`);
        if (group) for (let o of group) collide(o);
      }
    for (let o of this.people) collide(o);
    if (Math.max(Math.abs(this.X), Math.abs(this.Z)) > limit) {
      this.hitObject({ type: "edge" }, 0, (Math.sign(previous) * p.length) / 2);
      this.X = ox;
      this.Z = oz;
      if (Math.sign(c.v) === Math.sign(previous)) c.v = 0;
    }
  }
}
