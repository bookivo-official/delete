import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("shots", { recursive: true });
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
  ],
});
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  await p.addInitScript(() => {
    let q = [],
      n = 0;
    window.requestAnimationFrame = (f) => q.push(f);
    window.tick = () => {
      n += 400;
      q.splice(0).forEach((f) => f(n));
    };
  });
  await p.goto(process.env.VX_DEV || "http://localhost:4251/");
  const go = async (a) =>
    p
      .locator('[data-a="' + a + '"]')
      .first()
      .evaluate((e) => e.click());
  await go("Mode");
  await go("mode3");
  await go("Home");
  await go("Play");
  await p.waitForSelector("#rocket", { state: "attached", timeout: 90000 });
  const c = await p.context().newCDPSession(p);
  for (const [width, height] of [
    [390, 844],
    [844, 390],
  ]) {
    await p.setViewportSize({ width, height });
    const touchPoints = [];
    for (const [id, key] of ["KeyW", "Rocket", "KeyD"].entries()) {
      const {
        x,
        y,
        width: w,
        height: h,
      } = await p.locator("[data-key=" + key + "]").boundingBox();
      touchPoints.push({ x: x + w / 2, y: y + h / 2, id });
      await c.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints,
      });
    }
    await p.evaluate(() => {
      tick();
      tick();
      tick();
    });
    await p.screenshot({ path: "shots/boost" + width + ".jpg", quality: 92 });
    assert.equal(await p.locator(".held").count(), 3);
    assert.equal(await p.locator("#hud.boost").count(), 1);
    await c.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    await p.evaluate(() => tick());
    assert.equal(await p.locator(".held").count(), 0);
    assert.equal(await p.locator("#hud.boost").count(), 0);
    console.log(width, "touch boost, steering, accelerator and release passed");
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
