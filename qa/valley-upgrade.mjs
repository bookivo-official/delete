import assert from "node:assert/strict";
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
const browser = await chromium.launch({
  ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}),
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--ignore-gpu-blocklist",
    "--use-angle=swiftshader",
  ],
});
await mkdir("shots", { recursive: true });
const url = process.env.VX_URL || "http://127.0.0.1:4173/";
const errors = [];
try {
  const p = await browser.newPage({ viewport: { width: 900, height: 530 } });
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" || /using fallback/i.test(m.text()))
      errors.push(m.text());
  });
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(`${r.status()} ${r.url()}`);
  });
  await p.addInitScript(() => {
    let queue = [],
      now = 0;
    requestAnimationFrame = (cb) => queue.push(cb);
    window.vxFrame = (n = 1, dt = 65) => {
      for (let i = 0; i < n; i++) {
        let q = queue;
        queue = [];
        now += dt;
        for (const f of q) f(now);
      }
    };
  });
  await p.goto(url);
  const act = async (action) => {
    const el = p.locator(`[data-a="${action}"]`).first();
    await el.waitFor({ state: "attached", timeout: 30000 });
    await el.evaluate((el) => el.click());
  };
  const ready = (sel) =>
    p.locator(sel).first().waitFor({ state: "attached", timeout: 60000 });
  const select = (k, v) => p.locator(`[data-k="${k}"]`).selectOption(String(v));
  await ready("[data-a=Play]");
  for (const [track, quality] of [
    [2, 3],
    [6, 3],
    [2, 0],
  ]) {
    await act("Settings");
    await select("Quality", quality);
    await act("Home");
    await act("Tracks");
    await act("track" + track);
    await act("Home");
    await act("Mode");
    await act("mode3");
    await act("Home");
    await act("Play");
    await ready("#hud");
    await p.evaluate(() => vxFrame(2));
    await p.keyboard.down("w");
    await p.evaluate(() => vxFrame(6, 250));
    await p.waitForFunction(
      () =>
        Number(
          document
            .querySelector("#speed")
            ?.innerText.match(/(\d+)\s*KM\/H/i)?.[1],
        ) > 22,
      null,
      { timeout: 30000 },
    );
    await p.keyboard.up("w");
    const speed = await p.locator("#speed").innerText();
    const pixels = await p.locator("canvas").first().boundingBox();
    assert.ok(
      Number(speed.match(/(\d+)\s*KM\/H/i)?.[1]) > 0,
      `Vehicle did not accelerate: ${speed}`,
    );
    assert.ok(pixels.width > 0 && pixels.height > 0);
    await p.screenshot({
      path: `shots/track-${track}-quality-${quality}.jpg`,
      quality: 90,
      timeout: 85000,
    });
    await p.keyboard.press("c");
    await p.waitForTimeout(250);
    await p.keyboard.press("r");
    await p.waitForTimeout(230);
    console.log({ track, quality, speed });
    await act("Paused");
    await act("Home");
  }
  await act("Garage");
  const fleet = await p
    .locator("select")
    .evaluateAll((nodes) => nodes.map((x) => x.options.length));
  assert.ok(fleet.includes(25), `Garage listing count: ${fleet}`);
  await act("Test");
  await ready("#hud");
  assert.deepEqual(errors, []);
  console.log(
    "PASS: Alpine and Himalayan, economy mode, camera/reset, 25-car garage and test drive; no page/asset/shader errors.",
  );
} finally {
  if (errors.length) console.log(errors);
  await browser.close();
}
