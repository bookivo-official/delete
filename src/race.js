import { cars, stats } from "./data.js";
import { clamp, mix } from "./track.js";
export const drivers = ["Mika", "Jett", "Sora", "Rafa", "Kaia", "Leon", "Axel"];
function racer(id, u, s, x) {
  let spec = stats(id, u);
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
    const rivals = cars
      .map((_, i) => i)
      .filter(
        (i) =>
          i !== profile.car &&
          (!options.Class || cars[i][1] === cars[profile.car][1]),
      );
    if (!rivals.length) rivals.push(profile.car);
    this.track = track.id;
    this.mode = mode;
    this.laps = mode ? 1 : laps;
    this.diff = diff;
    this.me = racer(
      profile.car,
      profile.styles[profile.car].u,
      0,
      mode ? 0 : 2.5,
    );
    this.trace = [];
    this.ghost =
      profile.settings.Ghost && mode === 1
        ? profile.records[track.id]?.trace
        : null;
    this.all = [this.me];
    for (let i = 0; !mode && i < count; i++)
      this.all.push(
        racer(
          rivals[(i + profile.car) % rivals.length],
          [],
          8 * (1 + (i >> 1)),
          i % 2 ? 2.5 : -2.5,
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
    c.think = 0.32 - 0.062 * d + i * 0.004;
    let bend = t.curveAt(c.s + 15, 28),
      line = clamp(-bend * 170, -4, 4) + (i % 2 ? -1 : 1) * 2.34;
    let target = (0.71 + 0.056 * d + i * 0.009) * c.spec.max;
    for (let s = 0; s < 125; s += 15) {
      let k = Math.abs(t.curveAt(c.s + s, 16));
      target = Math.min(
        target,
        Math.sqrt((27 + d * 4 + i * 0.5) / (0.002 + k) + s * c.spec.b * 1.5),
      );
    }
    if (Math.sin(this.clock * 0.52 + i * 9) > 0.97) {
      target *= 0.84 + d * 0.04;
      line += 1.3;
    }
    for (let car of this.all) {
      let gap = car.s - c.s;
      if (car === c || gap > 26 || gap < -20) continue;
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
      if (b !== c && Math.abs(b.s - c.s) < 7 && Math.abs(b.x - line) < 2.5)
        line = clamp(b.x + (c.x > b.x ? 3 : -3), -7, 7);
    if (i % 3 === 1 && Math.abs(bend) < 0.006) line = clamp(line + 1.45, -6, 6);
    let steer = clamp(
      (clamp(line, -6, 6) - c.x) * 0.33 -
        c.side * 0.135 -
        (bend * c.v * c.v) / 105,
      -1,
      1,
    );
    return (c.cmd = {
      gas: c.v < target,
      brake: c.v > target + 3,
      steer,
      boost:
        target - c.v > 9 &&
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
      c.s = Math.max(
        -40,
        c.s + c.v * dt * Math.cos(c.slide) * clamp(1 - k * c.x, 0.72, 1.3),
      );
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
