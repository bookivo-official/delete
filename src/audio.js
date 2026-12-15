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
  engine = volume(gain);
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
  n.start();
  update(s);
  tone(65, 0.48, 140);
}
export function tone(
  hz = 480,
  len = 0.08,
  to = hz * 0.64,
  out = bus,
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
export function update(s, r) {
  if (!ctx) return;
  let t = ctx.currentTime,
    c = r?.me,
    v = Math.abs(c?.v || 0),
    rpm = v % 14;
  function set(g, value) {
    g.gain.setTargetAtTime(value, t, 0.045);
  }
  set(gain, s.Sound);
  set(bus, s.Effects * 0.009);
  set(
    engine,
    c
      ? s.Engine *
          (0.00042 + Math.min(1, v / 55) * 0.00024 + (c.boost ? 0.00016 : 0))
      : 0,
  );
  set(music, s.Music * 0.008);
  set(
    wind,
    c ? v * 0.002 + (c.boost ? 0.51 : 0) + (r.impact > 0 ? r.impact : 0) : 0,
  );
  osc.forEach((o, i) =>
    o.frequency.setTargetAtTime(
      (i + 1) * (35 + (c?.id || 0) * 2 + rpm * 6 + v * 0.6),
      t,
      0.055,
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
