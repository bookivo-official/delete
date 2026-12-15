import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/tmp/chromium",
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
    "--ignore-gpu-blocklist",
  ],
});
const errors = [];
await mkdir("shots", { recursive: true });
try {
  const p = await b.newPage({ viewport: { width: 800, height: 510 } });
  p.on("console", (m) => {
    if (m.type() === "error" || /fallback/i.test(m.text()))
      errors.push(m.text());
  });
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript(() => {
    let queue = [],
      now = 0;
    requestAnimationFrame = (fn) => queue.push(fn);
    window.vxFrame = (n = 1, dt = 45) => {
      for (let i = 0; i < n; i++) {
        let q = queue;
        queue = [];
        now += dt;
        for (const f of q) f(now);
      }
    };
  });
  const url = process.env.VX_DEV || "http://127.0.0.1:4174/";
  await p.goto(url);
  const act = async (n) => {
    const e = p.locator(`[data-a="${n}"]`).first();
    await e.waitFor({ state: "attached" });
    await e.evaluate((el) => el.click());
  };
  await act("Settings");
  await p.locator('[data-k="Quality"]').selectOption("3");
  await act("Home");
  await act("Garage");
  await p.evaluate(() => vxFrame(6));
  await p.screenshot({
    path: "shots/garage-detail.jpg",
    quality: 91,
    timeout: 85000,
  });
  await act("Home");
  await act("Mode");
  await act("mode2");
  await act("Home");
  await act("Tracks");
  await act("track2");
  await act("Home");
  await act("Play");
  await p.locator("#hud").waitFor({ state: "attached", timeout: 45000 });
  await p.evaluate(() => vxFrame(2));
  await p.evaluate(() => {
    const race = qa.r;
    race.clock = 5;
    race.me.s = 68;
    race.me.v = 27;
    race.me.x = 1.1;
  });
  await p.evaluate(() => vxFrame(6));
  await p.keyboard.down("a");
  await p.keyboard.down("w");
  await p.keyboard.down("Space");
  await p.evaluate(() => vxFrame(8, 100));
  const first = await p.evaluate(() => ({
    drift: qa.r.drifting,
    slide: qa.r.me.slide,
    speed: qa.r.me.v,
    x: qa.r.me.x,
  }));
  await p.screenshot({
    path: "shots/alpine-drift.jpg",
    quality: 91,
    timeout: 85000,
  });
  await p.evaluate(() => vxFrame(5, 50));
  await p.screenshot({
    path: "shots/alpine-drift-next.jpg",
    quality: 91,
    timeout: 85000,
  });
  await p.keyboard.up("Space");
  await p.keyboard.up("a");
  await p.keyboard.up("w");
  assert.ok(first.drift || Math.abs(first.slide) > 0.25, JSON.stringify(first));
  assert.deepEqual(errors, []);
  console.log("DRIFT_RENDERED", first, "no WebGL or application errors");
} finally {
  if (errors.length) console.log(errors);
  await b.close();
}
