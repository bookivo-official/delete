import { radioPlaying, syncSound } from "./music.js";
import { MAX_RIVALS } from "./race.js";
import { source } from "./assets.js";
let ui,
  ambient,
  rivals,
  samples = [],
  voices = [],
  ignition,
  lastCar,
  gear,
  filter,
  starter,
  noise;
let ctx,
  gain,
  osc,
  bus,
  engine,
  music,
  wind,
  beat = 0;
export function init(s) {
  if (!window.AudioContext) return;
  if (ctx) {
    ctx.resume();
    return;
  }
  ctx = new AudioContext();
  function volume(parent) {
    let g = ctx.createGain();
    g.gain.value = 0;
    g.connect(parent);
    return g;
  }
  gain = volume(ctx.destination);
  bus = volume(gain);
  filter = ctx.createBiquadFilter();
  filter.connect(gain);
  engine = volume(filter);
  ui = volume(gain);
  ambient = volume(gain);
  rivals = volume(filter);
  async function sample(name, i) {
    try {
      const buffer = await ctx.decodeAudioData(
        await (await fetch(source(name))).arrayBuffer(),
      );
      if (i === 3) {
        ignition = buffer;
        if (lastCar) start();
        return;
      }
      const node = ctx.createBufferSource(),
        g = volume(filter);
      node.buffer = buffer;
      node.loop = true;
      node.connect(g);
      node.start();
      samples[i] = { node, g };
    } catch (e) {
      console.warn("Synth fallback", name);
    }
  }
  [
    "loop_0.wav",
    "acc_05570.mp3",
    "acc_5500.ogg",
    "engine_start_01.mp3",
  ].forEach(sample);
  for (let i = 0; i < MAX_RIVALS; i++) {
    let pan = ctx.createStereoPanner(),
      o = ctx.createOscillator(),
      g = volume(pan);
    pan.connect(rivals);
    o.type = "triangle";
    o.connect(g);
    o.start();
    voices.push({ g, pan, o });
  }
  music = volume(gain);
  wind = volume(bus);
  osc = [1, 2, 3].map((x, i) => {
    let o = ctx.createOscillator(),
      filter = ctx.createBiquadFilter();
    filter.frequency.value = 760;
    filter.Q.value = 0.55;
    o.type = i ? "triangle" : "sawtooth";
    o.connect(filter);
    filter.connect(engine);
    o.start();
    return o;
  });
  let b = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate),
    arr = b.getChannelData(0);
  for (let i = 1; i < arr.length; i++)
    arr[i] = 0.9 * arr[i - 1] + 0.1 * (Math.random() * 2 - 1);
  let n = ctx.createBufferSource();
  n.buffer = b;
  n.loop = true;
  n.connect(wind);
  noise = ctx.createBiquadFilter();
  noise.type = "bandpass";
  noise.Q.value = 0.65;
  n.connect(noise);
  noise.connect(ambient);
  n.start();
  update(s);
  tone(65, 0.48, 140);
}
export function tone(
  hz = 480,
  len = 0.08,
  to = hz * 0.64,
  out = ui,
  type = "sine",
) {
  if (!ctx) return;
  let o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime;
  o.type = type;
  o.connect(g);
  g.connect(out);
  o.frequency.value = hz;
  o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.value = 0.21;
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.start();
  o.stop(t + len);
}
function start() {
  if (!ignition) return;
  starter = ctx.createBufferSource();
  starter.buffer = ignition;
  starter.connect(bus);
  starter.start(0, 0, 2.35);
}
export function update(s, r, view) {
  syncSound(s);
  if (!ctx) return;
  let t = ctx.currentTime,
    c = r?.me,
    v = Math.abs(c?.v || 0),
    rpm = c?.rpm || 900;
  const set = (g, x) => g.gain.setTargetAtTime(x, t, 0.045);
  if (c !== lastCar) {
    starter?.stop();
    if (c && !c.ignited) {
      c.ignited = true;
      start();
    }
    lastCar = c;
    gear = c?.gear;
  }
  if (c && gear !== c.gear) {
    tone(133, 0.125, 42, bus, "triangle");
    gear = c.gear;
  }
  const rev = rpm / (c?.spec.redline || 7000),
    level =
      c && r.hp !== 0
        ? s.Engine * 0.01 * (c.shift ? 0.55 : c.brake ? 0.52 : 1)
        : 0;
  const high = /six|Hybrid|V10|V12/i.test(c?.spec.engine);
  set(gain, s.Sound * s.Master * 0.01);
  set(ui, s.Interface * 0.01);
  set(bus, s.Effects * 0.007);
  set(music, radioPlaying() ? 0 : s.Music * 0.006);
  set(engine, level * (0.047 + 0.033 * rev));
  set(rivals, c ? s.Opponents * 0.01 : 0);
  filter.frequency.setTargetAtTime(view === 3 ? 820 : 7500, t, 0.07);
  set(
    ambient,
    c
      ? s.Ambience *
          0.01 *
          ([0.19, 0.24, 0.25, 0.39, 0.31, 0.32, 0.42, 0.35][r.track] +
            (r.weather === 3 ? 0.8 : r.weather === 2 ? 0.46 : 0))
      : 0,
  );
  noise.frequency.setTargetAtTime(
    r?.weather === 3 ? 3400 : r?.track === 3 ? 380 : 620,
    t,
    0.14,
  );
  set(
    wind,
    c ? v * 0.006 + (c.boost ? 0.43 : 0) + (r.impact > 0 ? r.impact : 0) : 0,
  );
  samples.forEach(({ node, g }, i) => {
    node.playbackRate.setTargetAtTime(
      i ? 0.49 + rev * 0.99 : 0.51 + 0.81 * rev,
      t,
      0.047,
    );
    set(
      g,
      level *
        (i === 0 ? 0.24 * (1 - rev) : i === (high ? 2 : 1) ? 0.42 : 0.042),
    );
  });
  voices.forEach(({ g, pan, o }, i) => {
    const a = r?.all[i + 1];
    if (!a || a.finish) {
      set(g, 0);
      return;
    }
    const len = r.t.len,
      dz = a.s - c.s - Math.round((a.s - c.s) / len) * len,
      dx = a.x - c.x;
    set(g, 0.18 / (1 + (dx * dx + dz * dz) / 95));
    pan.pan.setTargetAtTime(Math.tanh(dx / 5), t, 0.055);
    o.frequency.setTargetAtTime(
      (a.rpm / 32) * (1 + (Math.sign(dz) * (v - a.v)) / 345),
      t,
      0.055,
    );
  });
  osc.forEach((o, i) =>
    o.frequency.setTargetAtTime(
      ((i + 1) * rpm) / (high ? 18 : c?.spec.engine === "Diesel" ? 39 : 26),
      t,
      0.042,
    ),
  );
  if (t > beat) {
    beat = t + 0.225;
    let n = Math.round(t * 4.44) % 16;
    let f = [55, 65.41, 49, 41.2][n >> 2];
    tone(f, 0.32, f, music, "triangle");
    if (n % 2 === 0) tone(124, 0.19, 31, music);
    if ([1, 4, 7, 13].includes(n)) tone(f * 6, 0.26, f * 6, music);
    if (r?.drifting || (c?.brake && v > 10))
      tone(1000, 0.22, 680, bus, "triangle");
  }
}

// A short transient followed by filtered debris, routed through Effects.
export function collision(type, strength) {
  if (!ctx) return;
  const blast = type === "blast",
    wood = type === "tree" || type === "log";
  const length = blast ? 1.75 : wood ? 0.58 : 0.34;
  const samples = ctx.createBuffer(
    1,
    Math.floor(ctx.sampleRate * length),
    ctx.sampleRate,
  );
  const data = samples.getChannelData(0);
  let low = 0;
  for (let i = 0; i < data.length; i++) {
    const t = i / ctx.sampleRate;
    low += (Math.random() * 2 - 1 - low) * (blast ? 0.044 : wood ? 0.18 : 0.46);
    data[i] =
      low *
      Math.exp((-4 * t) / length) *
      (blast ? 3.8 : 0.6 + strength) *
      (wood ? 1 + 0.55 * Math.sin(55 * t) : 1);
  }
  const source = ctx.createBufferSource();
  source.buffer = samples;
  source.connect(bus);
  source.start();
  tone(
    blast ? 115 : wood ? 194 : 132,
    length,
    blast ? 22 : 46,
    bus,
    "triangle",
  );
  if (type === "lamp" || type === "building" || type === "rock")
    for (let f of [1380, 2130, 3050]) tone(f, 0.13, f * 0.72, bus);
}
