import assert from "node:assert/strict";

import { chromium } from "playwright";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/tmp/chromium",
  args: ["--no-sandbox", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});
const page = await browser.newPage({ viewport: { width: 720, height: 450 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error" || /Using fallback/.test(m.text())) errors.push(m.text());
});
await page.context().setOffline(true);
await page.addInitScript(() => {
  let frames = [], time = 0;
  window.requestAnimationFrame = (f) => frames.push(f);
  window.step = (count = 1) => {
    for (let n = 0; n < count; n++) {
      const a = frames;
      frames = [];
      time += 66;
      for (const f of a) f(time);
    }
  };
});
const act = async (name) => {
  const target = page.locator(`[data-a="${name}"]`).first();
  await target.waitFor({ state: "attached", timeout: 45000 });
  await target.evaluate((x) => x.click());
};
try {
  // Provide just the top-level document. Chromium can disable file: navigation.
  const entry = "http://localhost/Velocity-X.html";
  await page.route("**/*", route => {
    if (route.request().url() === entry)
      return route.fulfill({path:"Velocity-X.html",contentType:"text/html"});
    errors.push(route.request().url().slice(0,120));
    return route.abort();
  });
  await page.goto(entry);
  await act("Garage");
  assert.equal(await page.locator("[data-k=Vehicle] option").count(), 26);
  await page.locator("[data-k=Vehicle]").selectOption("18");
  await act("Test");
  await page.locator("#hud").waitFor({ state: "attached", timeout: 45000 });
  await page.keyboard.down("w");
  await page.evaluate(() => window.step(28));
  await page.keyboard.up("w");
  const speed = await page.locator("#speed").innerText();
  assert.ok(Number(speed.match(/(\d+)\s*KM/i)?.[1]) > 0);
  assert.deepEqual(errors, []);
  console.log("Live network disabled: all 26 in menu; Blender Ridge 4X test-drive", speed);
} finally {
  await browser.close();
}
