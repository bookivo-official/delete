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
const p = await b.newPage({ viewport: { width: 980, height: 630 } });
const seen = new Set(),
  errors = [];
p.on("response", (r) => {
  if (r.ok() && /solstice_.*\.glb/.test(r.url()))
    seen.add(r.url().split("/").at(-1));
});
p.on("pageerror", (e) => errors.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error" || /fallback for solstice/i.test(m.text()))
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
const act = async (n) => {
  const l = p.locator('[data-a="' + n + '"]').first();
  await l.waitFor({ state: "attached" });
  await l.evaluate((e) => e.click());
};
const quality = async (q) => {
  await act("Settings");
  await p.locator("[data-k=Quality]").selectOption(q + "");
  await act("Home");
};
const pick = async (id = 25) => {
  await act("Garage");
  await p.locator("[data-k=Vehicle]").selectOption(String(id));
  assert.equal(await p.locator("[data-k=Vehicle] option").count(), 26);
};
const mounted = (location) =>
  p.evaluate((location) => {
    const root =
      location === "garage"
        ? window.vxGarageModel
        : window.vxWildlifeCamera?.scene;
    let body = 0,
      wheel = 0,
      parts = 0;
    root?.traverse((o) => {
      if (o.name === "Blender Solstice body") {
        body++;
        parts += o.children.length;
      }
      if (o.name === "Blender Solstice wheel") wheel++;
    });
    const hud = document.querySelector("#speed")?.innerText;
    return { body, wheel, parts, hud };
  }, location);
const shot = async (name) => {
  const data = await p.evaluate(() => {
    window.vxStep();
    return [...document.querySelectorAll("canvas")]
      .sort((a, b) => b.width * b.height - a.width * a.height)[0]
      .toDataURL("image/jpeg", 0.93)
      .split(",")[1];
  });
  await writeFile("shots/" + name + ".jpg", Buffer.from(data, "base64"));
};
try {
  await p.goto(url);
  await pick(8);
  await p.evaluate(() => window.vxStep(2));
  const original = await mounted("garage");
  assert.equal(original.body, 0);
  assert.equal(original.wheel, 0);
  assert.match(await p.locator(".garage h2").innerText(), /Solstice SV/i);
  await act("Home");
  for (const q of [3, 0]) {
    await quality(q);
    await pick();
    assert.match(await p.locator(".garage h2").innerText(), /Solstice Apex/i);
    assert.match(await p.locator(".garage small").first().innerText(), /FREE/);
    assert.match(
      await p.locator("[data-a=Select]").innerText(),
      /drive|select car/i,
    );
    await p.evaluate(() => window.vxStep(2));
    const g = await mounted("garage");
    assert.equal(g.body, 1);
    assert.equal(g.wheel, 4);
    assert(g.parts >= 7);
    if (q === 3) await shot("solstice-garage-high");
    await act("Test");
    await p.locator("#hud").waitFor({ state: "attached", timeout: 60000 });
    await p.keyboard.down("w");
    await p.evaluate(() => window.vxStep(13));
    await p.keyboard.up("w");
    const d = await mounted("drive");
    assert.equal(d.body, 1);
    assert.equal(d.wheel, 4);
    assert.ok(Number(d.hud.match(/(\d+)\s*KM\/H/i)?.[1]) > 0);
    await shot("solstice-drive-" + q);
    await act("Paused");
    await act("Garage");
    await act("Home");
    console.log({ q, g, d });
  }
  await p.evaluate(async () => {
    const { defaults, key } = await import("/src/data.js");
    const s = defaults();
    s.version = 1;
    s.car = 0;
    s.owned = [0];
    s.cash = 133;
    s.name = "Legacy QA";
    s.styles = s.styles.slice(0, 8);
    localStorage.setItem(key, JSON.stringify(s));
  });
  await p.reload();
  await pick();
  assert.equal(
    (await p.locator("[data-a=Select]").innerText()).toLowerCase(),
    "select car",
  );
  assert.equal(await p.evaluate(() => window.qa.p.cash), 133);
  await act("Select");
  assert.equal(await p.evaluate(() => window.qa.p.car), 25);
  assert.equal(await p.evaluate(() => window.qa.p.cash), 133);
  assert.deepEqual([...seen].sort(), [
    "solstice_blender.glb?v=reference2",
    "solstice_tire.glb?v=reference2",
  ]);
  assert.deepEqual(errors, []);
  console.log(
    "PASS actual Blender body and four wheel instances at High/Very Low, both assets present, free on fresh and migrated profile, 26-car garage and retained procedural #09",
  );
} finally {
  await b.close();
}
