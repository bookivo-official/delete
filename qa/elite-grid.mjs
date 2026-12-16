import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
await mkdir("shots", { recursive: true });
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/tmp/chromium",
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
const p = await b.newPage({ viewport: { width: 940, height: 560 } });
const fetched = new Set(),
  errors = [];
p.on("response", (r) => {
  if (r.ok() && /\/art\/.*\.glb/.test(r.url()))
    fetched.add(r.url().split("/").at(-1).split("?")[0]);
});
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (/Using fallback for (vx_|solstice_)/.test(m.text()))
    errors.push(m.text());
});
await p.addInitScript(() => {
  let q = [],
    n = 0;
  window.requestAnimationFrame = (f) => q.push(f);
  window.vxStep = (k = 1) => {
    for (let i = 0; i < k; i++) {
      const a = q;
      q = [];
      n += 490;
      for (const f of a) f(n);
    }
  };
});
const url = process.env.VX_DEV || "http://127.0.0.1:4200/";
const action = async (name) => {
  const el = p.locator(`[data-a="${name}"]`).first();
  await el.waitFor({ state: "attached" });
  await el.evaluate((target) => target.click());
};
p.setDefaultTimeout(120000);
try {
  await p.goto(url);
  await action("Play");
  await p.locator("#hud").waitFor({ state: "attached", timeout: 120000 });
  await p.keyboard.down("w");
  await p.evaluate(() => {
    if (window.qa) window.qa.update(5.4, { gas: true, steer: 0 });
    else window.vxStep(10);
    window.vxStep();
  });
  await p.keyboard.up("w");
  const info = await p.evaluate(() => {
    let wheels = 0,
      body = 0;
    for (const root of window.vxRaceModels || [])
      root.traverse((o) => {
        if (/^Blender (fleet|Solstice) body$/.test(o.name)) body++;
        if (/^Blender (fleet|Solstice) wheel$/.test(o.name)) wheels++;
      });
    return {
      position: document.querySelector("#position").innerText,
      speed: document.querySelector("#speed").innerText,
      elite: document.querySelectorAll(".elite-dot").length,
      wheels,
      body,
    };
  });
  console.log(info, errors);
  await p.screenshot({
    path: "shots/elite-grid.jpg",
    quality: 94,
    timeout: 120000,
  });
  assert.match(info.position, /\/ 11/);
  assert.equal(info.elite, 4);
  if (info.body) {
    assert.equal(info.body, 11);
    assert.equal(info.wheels, 44);
    await p.evaluate(() => {
      window.qa.update(150, { gas: true, steer: 0 });
      window.vxStep();
    });
    assert.equal(await p.locator(".elite").count(), 4);
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
