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
p.on("pageerror", (e) => console.log(e.stack));
p.on("console", (m) => {
  if (m.type() === "error") {
    console.log(m.text().slice(0, 550));
    errors.push(m.text());
  }
});
async function capture(name) {
  await p.evaluate(() => window.vxStep());
  await p.screenshot({ path: "shots/" + name + ".jpg", quality: 94 });
  console.log(name, await p.locator("#position").innerText());
}
try {
  await p.goto(url);
  await action("Garage");
  const select = p.locator("[data-k=Vehicle]");
  assert.equal(await select.locator("option").count(), 30);
  await select.evaluate((el) => {
    el.value = "27";
    el.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await action("Preset");
  await action("Select");
  await action("Mode");
  await action("Elite tuning");
  for (const driver of ["Mika", "Jett", "Sora", "Rafa"]) {
    const control = p.locator('[data-k="' + driver + '"]');
    assert.equal(await control.inputValue(), "0");
    await control.evaluate((el) => {
      el.value = "2";
      el.dispatchEvent(new Event("change", { bubbles: true }));
    });
  }
  await action("Mode");
  await action("mode4");
  await action("Home");
  await action("Play");
  await p.locator("#hud").waitFor({ state: "attached" });
  assert(fetched.has("walkers.glb") && fetched.has("vx_car_27.glb"));
  console.log("Loaded");
  await p.keyboard.down("w");
  await capture("town");
  await p.keyboard.up("w");
  if (await p.evaluate(() => !!window.qa)) {
    assert(
      await p.evaluate(
        () => window.qa.r.me.v > 0 && window.qa.r.me.spec.max * 3.6 === 298,
      ),
    );
    await p.evaluate(() => {
      const r = qa.r;
      r.X = 3;
      r.Z = 337;
      r.me.v = 0;
    });
    await capture("woods");
    assert(
      await p.evaluate(() => {
        const r = qa.r;
        const tree = r.scenery.find(
          (o) => o.type === "tree" && o.z > 325 && Math.abs(o.x) < 35,
        );
        r.X = tree.x;
        r.Z = tree.z - 3.43;
        r.me.v = 22;
        qa.update(0.32, { steer: 0 });
        return tree.fell > 0 && r.hp < 100;
      }),
    );
    await capture("fall");
    await action("Repair");
    await p.evaluate(() => {
      qa.r.X = 3;
      qa.r.Z = 337;
    });

    await p.evaluate(() => {
      const r = qa.r;
      r.hp = 11;
      r.me.v = 16;
      r.hitObject({ type: "tree" }, 0.11, -3);
    });
    await capture("wheel");
    await p.evaluate(() => {
      const r = qa.r;
      r.me.v = 45;
      r.hitObject({ type: "rock" }, 1.1, 0.6);
    });
    await capture("fire");
    await p.evaluate(() => window.qa.update(2.22, { steer: 0 }));
    await capture("blast");
    assert.equal(await p.locator(".life").innerText(), "0%");
  }
  await action("Repair");
  assert.equal(await p.locator(".life").innerText(), "100%");
  await action("Paused");
  await action("Home");
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await b.close();
}
