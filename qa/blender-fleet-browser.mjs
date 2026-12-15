import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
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
const p = await b.newPage({ viewport: { width: 900, height: 580 } });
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
      n += 55;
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
const shot = async (name) => {
  const jpg = await p.evaluate(() => {
    window.vxStep();
    return document
      .querySelector("canvas")
      .toDataURL("image/jpeg", 0.93)
      .split(",")[1];
  });
  await writeFile("shots/" + name + ".jpg", Buffer.from(jpg, "base64"));
};
const garageReady = () => {
  const result = { bodies: 0, wheels: 0 };
  window.vxGarageModel?.traverse((o) => {
    if (/^Blender (fleet|Solstice) body$/.test(o.name)) result.bodies++;
    if (/^Blender (fleet|Solstice) wheel$/.test(o.name)) result.wheels++;
  });
  return result.bodies === 1 && result.wheels === 4;
};
try {
  await p.goto(url);
  await action("Garage");
  const select = p.locator("[data-k=Vehicle]");
  assert.equal(await select.locator("option").count(), 26);
  assert.equal(
    [...fetched].filter((n) => /^vx_car_/.test(n)).length,
    1,
    "lazy-loading initial body",
  );
  const ids =
    process.env.VX_FIRST !== undefined
      ? Array.from(
          { length: +process.env.VX_COUNT },
          (_, i) => i + +process.env.VX_FIRST,
        )
      : Array.from({ length: 26 }, (_, i) => i);
  for (const id of ids) {
    await select.selectOption(id + "");
    await p.waitForFunction(garageReady, {}, { polling: 40, timeout: 30000 });
    const expected =
      id === 25
        ? "solstice_blender.glb"
        : "vx_car_" + String(id).padStart(2, "0") + ".glb";
    assert(fetched.has(expected), expected);
    if ([0, 1, 2, 3, 6, 8, 11, 13, 18, 25].includes(id))
      await shot("fleet-garage-" + id);
    console.log(
      "Garage",
      id + 1,
      await p.locator(".garage h2").innerText(),
      "Blender body and four wheels",
    );
  }
  if (ids.length === 26) {
    await action("Home");
    for (const q of [3, 0]) {
      await action("Settings");
      await p.locator("[data-k=Quality]").selectOption(q + "");
      await action("Home");
      await action("Play");
      await p.locator("#hud").waitFor({ state: "attached", timeout: 60000 });
      await p.keyboard.down("w");
      await p.evaluate(() => window.vxStep(13));
      await p.keyboard.up("w");
      const actual = await p.evaluate(() => {
        let body = 0,
          wheels = 0;
        for (const root of window.vxRaceModels)
          root.traverse((o) => {
            if (/^Blender (fleet|Solstice) body$/.test(o.name)) body++;
            if (/^Blender (fleet|Solstice) wheel$/.test(o.name)) wheels++;
          });
        return {
          body,
          wheels,
          cars: window.qa.r.all.length,
          speed: document.querySelector("#speed")?.innerText,
        };
      });
      assert.ok(actual.cars > 1, "test a field of Blender rivals");
      assert.equal(actual.body, actual.cars);
      assert.equal(actual.wheels, 4 * actual.cars);
      console.log("Race", q, actual);
      await shot("fleet-grid-" + q);
      await action("Paused");
      await action("Garage");
      await action("Home");
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
