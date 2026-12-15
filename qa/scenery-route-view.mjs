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
const p = await b.newPage({ viewport: { width: 850, height: 530 } });
const errs = [];
p.on("pageerror", (e) => errs.push(e.message));
p.on("console", (m) => {
  if (m.type() === "error" || /Using fallback for/.test(m.text()))
    errs.push(m.text());
});
await p.addInitScript(() => {
  let q = [],
    t = 0;
  window.requestAnimationFrame = (f) => q.push(f);
  window.vxTerrainStep = (n = 1) => {
    for (let i = 0; i < n; i++) {
      const a = q;
      q = [];
      t += 62;
      for (const f of a) f(t);
    }
  };
});
const act = async (n) => {
  const e = p.locator('[data-a="' + n + '"]').first();
  await e.waitFor({ state: "attached" });
  await e.evaluate((el) => el.click());
};
const url = process.env.VX_DEV || "http://127.0.0.1:4202/";
for (const [track, q] of [
  [2, 3],
  [6, 3],
]) {
  await p.goto(url);
  await act("Settings");
  await p.locator("[data-k=Quality]").selectOption(q + "");
  await act("Home");
  await act("Mode");
  await act("mode3");
  await act("Home");
  await act("Tracks");
  await act("track" + track);
  await act("Home");
  await act("Play");
  await p.locator("#hud").waitFor({ state: "attached", timeout: 60000 });
  await p.keyboard.down("w");
  await p.evaluate(() => window.vxTerrainStep(14));
  await p.keyboard.up("w");
  const v = await p.evaluate(() => window.qa.r.me.v);
  assert.ok(v > 5);
  for (const [position, reverse] of (track===2
    ? [[302,false],[328,false],[391,false],[410,true],[475,true],[618,false]]
    : [[152,false],[295,true],[445,true],[588,false],[720,true],[808,false]])) {
    if (reverse) await p.keyboard.down("b");
    const pic = await p.evaluate(
      ([s, reverse]) => {
        const r = window.qa.r;
        r.me.s = s;
        r.me.x = reverse ? 4.4 : 0;
        r.me.v = 10;
        window.vxTerrainStep(2);
        const camera = window.vxWildlifeCamera?.camera;
        const c = [...document.querySelectorAll("canvas")].sort(
          (a, b) => b.width * b.height - a.width * a.height,
        )[0];
        if (!camera) throw Error("need real camera");
        return {
          camera: camera.position.toArray(),
          jpeg: c.toDataURL("image/jpeg", 0.91).split(",")[1],
        };
      },
      [position, reverse],
    );
    if (reverse) await p.keyboard.up("b");
    assert.ok(pic.camera.every(Number.isFinite));
    assert.ok(pic.jpeg.length > 12000);
    await writeFile(
      "shots/real-route-" + (process.env.VX_TAG || "base") + "-" + position + "-" +
        track +
        "-" +
        q +
        "-" +
        (reverse ? "rear" : "front") +
        ".jpg",
      Buffer.from(pic.jpeg, "base64"),
    );
    console.log({ track, q, position, reverse, velocity: v });
  }
}
assert.deepEqual(errs, []);
await b.close();
