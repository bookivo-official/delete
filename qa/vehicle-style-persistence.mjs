import assert from "node:assert/strict";
import { chromium } from "playwright";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/tmp/chromium",
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
const p = await b.newPage({ viewport: { width: 860, height: 540 } });
const errors = [];
p.on("pageerror", (err) => errors.push(err.message));
p.on("console", (msg) => {
  if (msg.type() === "error" || /Using fallback/.test(msg.text()))
    errors.push(msg.text());
});
const url = process.env.VX_DEV || "http://127.0.0.1:4255/";
const act = async (name) => {
  const el = p.locator(`[data-a="${name}"]`).first();
  await el.waitFor({ state: "attached", timeout: 50000 });
  await el.evaluate((x) => x.click());
};
const read = () =>
  p.evaluate(() => ({
    p: JSON.parse(localStorage.getItem("velocityX.v1") || "null"),
    id: window.vxGarageModel?.userData.carId,
  }));
try {
  await p.goto(url);
  await act("Garage");
  await p.locator("[data-k=Vehicle]").selectOption("25");
  assert.match(await p.locator(".garage small").first().innerText(), /FREE/);
  await act("tab1");
  await act("paint14");
  await p.locator("[data-k='Wheel color']").selectOption("2");
  await act("Select");
  const start = (await read()).p;
  assert(start?.owned.includes(25));
  assert.equal(start.cash, 1500);
  assert.equal(start.styles[25].paint, 14);
  assert.equal(start.styles[25].wheel, 2);
  assert.equal(start.styles.length, 26);
  await p.reload();
  await act("Garage");
  assert.equal(await p.locator("[data-k=Vehicle]").inputValue(), "25");
  await p.waitForFunction(
    () => {
      let actual = false;
      window.vxGarageModel?.traverse((o) => {
        if (
          o.material?.isMeshPhysicalMaterial &&
          o.material.roughness === 0.6 &&
          o.material.clearcoat === 0.12
        )
          actual = true;
      });
      return actual;
    },
    {},
    { polling: 55, timeout: 45000 },
  );
  const end = (await read()).p;
  assert.deepEqual(end.styles, start.styles);
  assert.deepEqual(errors, []);
  console.log(
    "Apex stays free, default wallet unchanged, saved matte paint and wheel colour render after reload, all 26 slots preserved",
  );
} finally {
  await b.close();
}
