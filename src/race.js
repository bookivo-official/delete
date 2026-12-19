import { cars, stats } from "./data.js";
import { clamp, mix } from "./track.js";
export const drivers = [
  "Mika",
  "Jett",
  "Sora",
  "Rafa",
  "Kaia",
  "Leon",
  "Axel",
  "Nico",
  "Zara",
  "Rei",
];
export const MAX_RIVALS = drivers.length;
const eliteCars = [10, 7, 6, 12, 8, 5];
const works = [3, 3, 3, 3, 3, 3];

function startingGrid(profile, options, count, trackId) {
  const allowed = cars
    .map((_, id) => id)
    .filter(
      (id) =>
        id !== profile.car &&
        (!options.Class || cars[id][1] === cars[profile.car][1]),
    );
  if (!allowed.length) allowed.push(profile.car);
  const ranked = options.Class
    ? [...allowed].sort((a, b) => cars[b][2] - cars[a][2])
    : eliteCars.filter(
        (id) => id !== profile.car && (trackId !== 6 || id !== 12),
      );
  const leaders = Array.from(
    { length: Math.min(4, count) },
    (_, i) => ranked[i % ranked.length],
  );
  const rest = allowed.filter(
    (id) =>
      !leaders.includes(id) &&
      (options.Class || !["Hypercar", "Formula"].includes(cars[id][1])),
  );
  const field = rest.length ? rest : allowed;
  // Rotate the supporting field when a different car is selected.
  return Array.from({ length: count }, (_, i) => {
    const elite = i < leaders.length;
    const id = elite ? leaders[i] : field[(profile.car + i - 4) % field.length];
    const car = racer(
      id,
      elite ? works.map((level) => level - (options[drivers[i]] || 0)) : [],
      8 * Math.ceil((count - i) / 2),
      i % 2 ? 2.5 : -2.5,
    );
    return Object.assign(car, { elite, driver: drivers[i] });
  });
}
function racer(id, u, s, x, preset) {
  let spec = stats(id, u, preset);
  return {
    id,
    spec,
    s,
    x,
    v: 0,
    side: 0,
    steer: 0,
    slide: 0,
    nitro: spec.n,
    cool: 0,
    boost: false,
    brake: false,
    pass: 0,
    cp: 0,
    lapStart: 0,
    wheel: 0,
    rpm: 950,
    gear: 1,
    shift: 0,
    heave: 0,
    spring: 0,
    tilt: 0,
    pitch: 0,
  };
}
export class Race {
  constructor(track, mode, laps, diff, count, profile, options = {}) {
    this.t = track;
    this.options = options;
    this.weather = options.Weather || 0;
    this.track = track.id;
    this.mode = mode;
    this.laps = mode ? 1 : laps;
    this.diff = diff;
    this.me = racer(
      profile.car,
      profile.styles[profile.car].u,
      0,
      mode ? 0 : 2.5,
      profile.styles[profile.car].preset,
    );
    this.obstacles = [];
    if (mode === 3)
      for (
        let s = 245, i = 0;
        s < track.len - 90;
        s += 570 + Math.sin(++i * 12.3) * 105
      ) {
        this.obstacles.push({
          s,
          type: i % 2 ? "fallen" : "log",
          x: i % 2 ? -2.85 : 2.85,
          length: i % 2 ? 8.4 : 4.45,
        });
      }
    this.trace = [];
    this.ghost =
      profile.settings.Ghost && mode === 1
        ? profile.records[track.id]?.trace
        : null;
    this.all = [this.me];
    if (!mode)
      this.all.push(
        ...startingGrid(
          profile,
          options,
          clamp(count, 0, MAX_RIVALS),
          track.id,
        ),
      );
    Object.assign(this, {
      clock: mode === 3 ? 0 : -3,
      pos: this.all.length,
      score: 0,
      combo: 0,
      peak: 0,
      hits: 0,
      passes: 0,
      lap: 1,
      splits: [],
      notice: "",
      ttl: 0,
      impact: 0,
      driftTime: 0,
      bank: 0,
    });
  }
  say(s) {
    this.notice = s;
    this.ttl = 1.25;
  }
  reset() {
    let c = this.me;
    c.s = Math.max(0, c.s - 3);
    c.x = c.side = c.v = c.slide = c.steer = 0;
    this.bank = this.combo = 0;
    this.invalid = this.mode === 1;
    this.say(this.invalid ? "Lap invalid • reset" : "Back on track");
  }
  ai(c, i, dt) {
    let t = this.t,
      d = this.diff;
    if ((c.think -= dt) > 0) return c.cmd;
    c.think = c.elite ? 0.092 - 0.014 * d : 0.32 - 0.062 * d + i * 0.004;
    let bend = t.curveAt(c.s + 15, 28),
      line = clamp(-bend * 170, -4, 4) + (i % 2 ? -1 : 1) * 2.34;
    const pace = c.elite
      ? [0.84, 0.978, 1.025, 1.06][d] - 0.004 * (i - 1)
      : 0.755 + 0.049 * d + 0.008 * (i % 4);
    let target = pace * c.spec.max;
    if (c.elite) {
      // Set up wide, clip the apex, then unwind steering on exit.
      const entry = t.curveAt(c.s + Math.max(20, c.v * 0.68), 24);
      line =
        clamp(100 * entry - 140 * bend, -2.5, 2.5) + (i % 2 ? -1 : 1) * 1.15;
    }
    for (let s = 0; s < 125; s += c.elite ? 10 : 15) {
      let k = Math.abs(t.curveAt(c.s + s, 16));
      target = Math.min(
        target,
        Math.sqrt(
          (c.elite
            ? [106, 202, 243, 275][d] * c.spec.g
            : 46 + d * 11 + i * 0.4) /
            (0.002 + k) +
            s * c.spec.b * (c.elite ? 1.8 : 1.5),
        ),
      );
    }
    if (!c.elite && Math.sin(this.clock * 0.52 + i * 9) > 0.97) {
      target *= 0.84 + d * 0.04;
      line += 1.3;
    }
    for (let car of this.all) {
      let gap = car.s - c.s;
      if (car === c || car.finish || gap > 26 || gap < -20) continue;
      if (gap < 0 && car.v > c.v - 2 && Math.abs(car.x - line) < 2.95)
        line = car.x + (car.x < c.x ? 3.15 : -3.15);
      if (Math.abs(car.x - line) < 2.6 && gap >= 0)
        line = car.x + (car.x > 0 ? -3.5 : 3.5);
      if (Math.abs(car.x - c.x) < 2.3 && gap > 0 && gap < 10)
        target = Math.min(target, car.v * 0.94);
      if (gap < 5 && gap > -5 && Math.abs(car.x - c.x) < 2.6)
        line = c.x + Math.sign(c.x - car.x || 1) * 3;
    }
    // Reserve space on the inside during a pass.
    for (let b of this.all)
      if (
        b !== c &&
        !b.finish &&
        Math.abs(b.s - c.s) < 7 &&
        Math.abs(b.x - line) < 2.5
      )
        line = clamp(b.x + (c.x > b.x ? 3 : -3), -7, 7);
    if (!c.elite && i % 3 === 1 && Math.abs(bend) < 0.006)
      line = clamp(line + 1.45, -6, 6);
    let steer = clamp(
      (clamp(line, -6, 6) - c.x) * 0.33 -
        c.side * 0.135 -
        c.v * c.v * (c.elite ? t.curveAt(c.s + 5, 9) / 153 : bend / 105),
      -1,
      1,
    );
    return (c.cmd = {
      gas: c.v < target,
      brake: c.v > target + 3,
      steer,
      boost: c.elite
        ? target - c.v > 3 &&
          c.v > 16 &&
          Math.abs(bend) < 0.016 &&
          Math.abs(c.x) < 6.4 &&
          (d > 0 || c.v > 45)
        : target - c.v > 9 &&
          c.v > 25 &&
          Math.abs(bend) < 0.004 &&
          Math.sin(this.clock * 0.7 + i) > 0,
    });
  }
  hit(c) {
    if (c === this.me && this.impact <= 0) {
      this.hits++;
      this.impact = 0.55;
      this.combo = this.bank = 0;
      this.score = Math.floor(this.score * 0.95);
      this.say("Contact");
    }
  }
  step(dt, input) {
    if (this.done) return;
    this.clock += dt;
    if (this.clock < 0) return;
    this.ttl -= dt;
    this.impact -= dt;
    let me = this.me,
      t = this.t;
    if (
      this.mode === 1 &&
      this.clock >= this.trace.length * 0.1 &&
      this.trace.length < 6000
    )
      this.trace.push([
        +me.s.toFixed(2),
        +me.x.toFixed(2),
        +me.slide.toFixed(2),
      ]);
    this.all.forEach((c, i) => {
      if (c.finish) return;
      let a = i ? this.ai(c, i, dt) : input,
        p = c.spec,
        v = c.v,
        speed = Math.abs(v),
        k = t.curveAt(c.s, 6),
        dirt = Math.abs(c.x) > 7.6;
      c.steer = mix(c.steer, a.steer || 0, 1 - Math.exp(-dt * 9));
      c.brake = !!a.brake;
      c.cool -= dt;
      c.boost = !!(a.boost && a.gas && v > 5 && c.nitro > 0 && c.cool <= 0);
      if (c.boost) {
        c.nitro = Math.max(0, c.nitro - dt);
        if (!c.nitro) c.cool = 2;
      } else if (!a.boost && v > 15 && this.impact <= 0)
        c.nitro = Math.min(
          p.n,
          c.nitro + dt * (0.13 + Math.abs(c.slide) * 0.55),
        );
      let slip = a.hand && speed > 9,
        limit = p.max * (c.boost ? 1.22 : 1);
      let fraction = speed / p.max,
        prev = c.gear;
      c.shift = Math.max(0, c.shift - dt);
      if (!c.shift) {
        if (c.gear < p.gears && fraction > p.ratios[c.gear - 1] * 0.964)
          c.gear++;
        else if (c.gear > 1 && fraction < p.ratios[c.gear - 2] * 0.81) c.gear--;
        if (prev !== c.gear) c.shift = p.shift;
      }
      c.throttle = !!a.gas;
      const rev = clamp(fraction / p.ratios[c.gear - 1], 0.09, 1),
        load = 1 - 0.49 * (rev - 0.69) ** 2;
      c.rpm = mix(c.rpm, Math.max(835, rev * p.redline), Math.min(1, dt * 15));
      const traction = [1, 0.99, 0.88, 0.74, 0.95, 0.62][this.weather],
        rough = t.id === 6;
      const torque = p.torque / p.m,
        launch = mix(
          clamp(0.72 + torque * 0.74, 0.81, 1.25) *
            (p.drive === "AWD" ? 1.11 : 1),
          1,
          clamp(speed / 35, 0, 1),
        );
      let acc =
        (a.gas
          ? p.a *
            load *
            launch *
            (c.shift ? 0.34 : 1) *
            (rough ? p.rough : 1) *
            Math.sqrt(traction)
          : 0) +
        (c.boost ? 18 : 0) -
        (a.brake ? (v > 0 ? p.b * traction : 6) : 0) -
        ((v * speed * p.a) / p.max ** 2) * (0.78 + 0.145 * p.drag);
      if (rough) acc -= v * (1 - p.rough) * 0.099;
      if (!a.gas && !a.brake) acc -= Math.sign(v) * Math.min(speed / dt, 2.2);
      if (dirt || slip) acc -= v * (dirt ? 0.51 * (1.42 - p.rough) : 0.115);
      c.v = clamp(v + acc * dt, -10, Math.max(limit, v - dt * 9));
      let grip =
          p.g *
          traction *
          (dirt || rough ? p.rough : 1) *
          (1 + p.downforce * fraction * fraction * 0.36),
        centrifugal = k * v * v;
      // Reduce remaining steering grip at high speed or under heavy braking.
      let available = clamp(
        1.14 - speed / 300 - (c.brake ? 0.16 : 0),
        0.61,
        1.08,
      );
      let force =
        ((c.steer * p.h * 2.78) / p.wheelbase) *
        clamp(speed * 1.18, 0, 29) *
        Math.sign(v) *
        (slip ? 1.35 : 1) *
        available *
        grip;
      if (speed > 25)
        c.v -=
          dt *
          Math.min(8, Math.abs(c.steer) * 2 + Math.abs(centrifugal) * 0.043);
      c.side +=
        dt *
        (force + centrifugal * 0.21 - c.side * (slip ? 1.65 : 3.25) * grip);
      c.side = clamp(c.side, -20, 20);
      c.slide = mix(
        c.slide,
        (slip ? 0.65 : 0.055) * c.steer * p.d * Math.min(1, speed / 23),
        dt * (slip ? 4 : 6) * grip,
      );
      c.x += c.side * dt;
      if (Math.abs(c.x) > 8.75) {
        if (c.side * Math.sign(c.x) > 1.4) {
          this.hit(c);
          c.v *= 0.67;
        }
        c.x = Math.sign(c.x) * 8.72;
        c.side = -Math.sign(c.x) * Math.max(2, Math.abs(c.side) * 0.35);
        c.slide *= 0.45;
      }
      c.tilt = mix(
        c.tilt,
        clamp(
          ((force - centrifugal) * 0.024 * p.cg) / p.stiffness,
          -0.128,
          0.128,
        ),
        dt * 6,
      );
      c.pitch = mix(c.pitch, clamp(acc * 0.002, -0.038, 0.038), dt * 7);
      c.wheel += (c.v * dt) / p.radius;
      let bump =
        (rough || dirt ? 1 : 0.075) *
        Math.sin(c.s * 1.32) *
        Math.cos(c.s * 0.35) *
        p.travel;
      c.spring +=
        ((bump - c.heave) * p.stiffness ** 2 * 4 -
          c.spring * p.stiffness * 2.5) *
        dt;
      c.heave += c.spring * dt;
      c.dirt = rough || dirt;
      const previousS = c.s;
      c.s = Math.max(
        -40,
        c.s + c.v * dt * Math.cos(c.slide) * clamp(1 - k * c.x, 0.72, 1.3),
      );
      if (this.mode === 3) {
        this.warning = "";
        for (const o of this.obstacles) {
          const gap =
            o.s + Math.round((previousS - o.s) / t.len) * t.len - previousS;
          const blocked =
            Math.abs(o.x - c.x) < (o.length + p.width) * 0.5 + 0.09;
          const clearance = p.length * 0.5 + 0.52;
          if (gap > 0 && gap < Math.max(85, speed * 3) && blocked)
            this.warning =
              (o.type === "log" ? "Log" : "Tree") +
              " • pass " +
              (o.x > 0 ? "left" : "right") +
              " • " +
              Math.ceil(gap) +
              " m";
          if (
            blocked &&
            Math.abs(gap) < clearance + Math.abs(c.s - previousS) &&
            gap * (c.s - previousS) > 0
          ) {
            c.s = previousS + gap - Math.sign(gap) * clearance;
            if (Math.abs(c.v) > 2) this.hit(c);
            c.v *= -0.22;
            this.say("Reverse and change lanes");
          }
        }
      }
      if (this.mode !== 3 && c.s >= ((c.cp + 1) * t.len) / 3) {
        c.cp++;
        if (!i) {
          this.splits.push(this.clock);
          if (c.cp % 3 === 0) {
            let lap = this.clock - c.lapStart;
            c.lapStart = this.clock;
            this.best = Math.min(this.best ?? Infinity, lap);
            this.lap = Math.min(this.laps, this.lap + 1);
            this.say("Lap complete");
          } else this.say("Sector " + (c.cp % 3));
        }
        if (c.cp === this.laps * 3) c.finish = this.clock;
      }
    });
    for (let i = 0; i < this.all.length; i++)
      for (let j = i + 1; j < this.all.length; j++) {
        let a = this.all[i],
          b = this.all[j],
          dx = a.x - b.x,
          ds = a.s - b.s;
        if (
          a.finish ||
          b.finish ||
          Math.abs(dx) > 2.12 ||
          Math.abs(ds) > (a.spec.length + b.spec.length) / 2
        )
          continue;
        this.hit(a);
        this.hit(b);
        if (Math.abs(dx) > 1.15 || Math.abs(ds) < 3) {
          let push = (2.14 - Math.abs(dx)) * 0.5 * Math.sign(dx || 1);
          a.x += push;
          b.x -= push;
          a.side += push * 4;
          b.side -= push * 4;
        } else {
          let front = ds > 0 ? a : b,
            back = ds > 0 ? b : a,
            imp = Math.max(0, back.v - front.v);
          back.s = front.s - (a.spec.length + b.spec.length) / 2 - 0.01;
          let ratio = front.spec.m / (front.spec.m + back.spec.m);
          back.v -= imp * 1.42 * ratio;
          front.v += imp * 0.69 * (1 - ratio);
          if (imp > 2) back.v *= 0.93;
          back.side += Math.sign(back.x - front.x || 1) * 2;
        }
      }
    for (let c of this.all) c.x = clamp(c.x, -8.75, 8.75);
    let pos =
      1 + this.all.slice(1).filter((c) => c.finish || c.s > me.s).length;
    let cleanPass = false;
    for (let c of this.all.slice(1)) {
      if (me.s > c.s + 2 && !c.pass) {
        c.pass = 1;
        this.passes++;
        cleanPass = true;
      }
    }
    if (cleanPass) {
      this.say("Overtake");
      me.nitro = Math.min(me.spec.n, me.nitro + 0.45);
    }
    this.pos = pos;
    this.peak = Math.max(this.peak, Math.round(me.v * 3.6));
    let angle = Math.abs(me.slide);
    this.drifting =
      angle > 0.19 && me.v > 10 && this.impact <= 0 && Math.abs(me.x) < 7.6;
    if (this.drifting) {
      this.combo += dt;
      this.driftTime = 1.2;
      this.mult = Math.min(5, 1 + Math.floor(this.combo));
      this.bank += dt * angle * me.v * 43 * this.mult;
    } else if ((this.driftTime -= dt) <= 0 || me.finish) {
      this.score += Math.floor(this.bank);
      this.bank = this.combo = 0;
    }
    if (me.finish) {
      this.score += Math.floor(this.bank);
      this.bank = 0;
      this.done = true;
      this.medal = t.targets.filter((x) => this.best > x).length;
    }
  }
}
