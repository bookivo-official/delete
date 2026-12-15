import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const base = process.env.VX_BASE || "http://127.0.0.1:4250/";
const updated = process.env.VX_DEV || "http://127.0.0.1:4251/";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/tmp/chromium",
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
await mkdir("shots", { recursive: true });
try {
  for (const [edition, url] of [
    ["before", base],
    ["after", updated],
  ]) {
    if (process.env.VX_ONLY && edition !== process.env.VX_ONLY) continue;
    const p = await b.newPage({ viewport: { width: 920, height: 576 } });
    const err = [];
    p.on("pageerror", (e) => err.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error" || /fallback for/.test(m.text()))
        err.push(m.text());
    });
    await p.addInitScript(() => {
      let callbacks = [],
        now = 0;
      Math.random = (() => {
        let n = 18282;
        return () =>
          ((n = (Math.imul(n, 1664525) + 1013904223) | 0) >>> 0) / 4294967296;
      })();
      window.requestAnimationFrame = (f) => callbacks.push(f);
      window.step = (k = 1) => {
        for (let i = 0; i < k; i++) {
          const a = callbacks;
          callbacks = [];
          now += 63;
          for (const cb of a) cb(now);
        }
      };
    });
    await p.goto(url);
    const act = async (name) => {
      const e = p.locator(`[data-a="${name}"]`).first();
      await e.waitFor({ state: "attached", timeout: 60000 });
      await e.evaluate((x) => x.click());
    };
    const quality = async (q) => {
      await act("Settings");
      await p.locator("[data-k=Quality]").selectOption(q + "");
      await act("Home");
    };
    const garage = async (id, q) => {
      await act("Garage");
      await p.locator("[data-k=Vehicle]").selectOption(String(id));
      await p.waitForFunction(
        ({ id, q, after }) => {
          const g = window.vxGarageModel;
          const apex = id === 25;
          if (!g || (after && g.userData.carId !== id)) return false;
          if (
            after &&
            q >= 2 &&
            !apex &&
            g.userData.wheelArt !== "Blender detail"
          )
            return false;
          if (after && (q < 2 || apex) && g.userData.wheelArt) return false;
          let ok = false;
          g.traverse((o) => {
            if (
              o.name === (apex ? "Blender Solstice body" : "Blender fleet body")
            )
              ok = true;
          });
          return ok;
        },
        { id, q, after: edition === "after" },
        { polling: 60, timeout: 50000 },
      );
    };
    const capture = async (phase, angle, edition) => {
      const result = await p.evaluate(
        ({ phase, angle }) => {
          window.step();
          const probe =
            phase === "garage" ? window.vxGarageProbe : window.vxWildlifeCamera;
          const scene = probe.room || probe.scene;
          const renderer = probe.renderer,
            c = probe.camera;
          if (phase === "garage") {
            const rad = angle || 0.75;
            c.clearViewOffset();
            c.fov = 38;
            c.updateProjectionMatrix();
            c.position.set(Math.sin(rad) * 7.8, 2.14, Math.cos(rad) * 7.8);
            c.lookAt(0, 0.8, 0);
            renderer.render(scene, c);
          }
          const raw = renderer.domElement.toDataURL("image/png").split(",")[1];
          const stats = { ...renderer.info.render };
          let clipped = null,
            painted = null;
          if (phase === "garage") {
            const maskMat = new (
              scene.children.find(
                (o) => o.isMesh && o.material?.isMeshBasicMaterial,
              )?.material.constructor ||
              scene.children
                .flatMap((g) => g.children)
                .find((o) => o.isMesh && o.material?.isMeshBasicMaterial)
                .material.constructor
            )({ color: 0xffffff, toneMapped: false });
            const paint = new Set();
            window.vxGarageModel.traverse((o) => {
              if (
                o.isMesh &&
                o.geometry &&
                o.material?.isMeshPhysicalMaterial &&
                (!o.material.name || o.material.name === "Vehicle paint")
              )
                paint.add(o);
            });
            const state = [];
            scene.traverse((o) => {
              if ((o.isMesh || o.isSprite) && o.visible) {
                state.push([o, o.visible, o.material]);
                if (paint.has(o)) o.material = maskMat;
                else o.visible = false;
              }
            });
            const bg = scene.background,
              fog = scene.fog;
            scene.background = null;
            scene.fog = null;
            renderer.render(scene, c);
            const sample = document.createElement("canvas");
            sample.width = renderer.domElement.width;
            sample.height = renderer.domElement.height;
            const draw = sample.getContext("2d", { willReadFrequently: true });
            draw.drawImage(renderer.domElement, 0, 0);
            const mask = draw.getImageData(
              0,
              0,
              sample.width,
              sample.height,
            ).data;
            for (const [o, v, m] of state) {
              o.material = m;
              o.visible = v;
            }
            scene.background = bg;
            scene.fog = fog;
            maskMat.dispose();
            renderer.render(scene, c);
            draw.drawImage(renderer.domElement, 0, 0);
            const rgba = draw.getImageData(
              0,
              0,
              sample.width,
              sample.height,
            ).data;
            clipped = 0;
            painted = 0;
            for (let i = 0; i < mask.length; i += 4)
              if (mask[i] > 245 && mask[i + 1] > 245 && mask[i + 2] > 245) {
                painted++;
                if (Math.min(rgba[i], rgba[i + 1], rgba[i + 2]) >= 249)
                  clipped++;
              }
          }
          return { raw, stats, painted, clipped };
        },
        { phase, angle },
      );
      const shot = result.raw;
      delete result.raw;
      return { result, shot };
    };
    for (const q of process.env.VX_Q ? [+process.env.VX_Q] : [3, 0]) {
      await quality(q);
      for (const id of process.env.VX_RACE_ONLY
        ? []
        : process.env.VX_PICK
          ? process.env.VX_PICK.split(",").map(Number)
          : q === 3
            ? [2, 3, 8, 13, 18, 25]
            : [25, 3]) {
        await garage(id, q);
        const { result, shot } = await capture("garage", 0.75, edition);
        assert.ok(result.painted > 200, JSON.stringify(result));
        console.log(edition, q, "garage", id, result);
        await writeFile(
          `shots/px-${edition}-${q}-g${id}.png`,
          Buffer.from(shot, "base64"),
        );
        await act("Home");
      }
      if (process.env.VX_GARAGE_ONLY) continue;
      if (process.env.VX_DAY || process.env.VX_NIGHT) {
        await act("Tracks");
        await act(process.env.VX_NIGHT ? "track0" : "track5");
        await p
          .locator("[data-k=Time]")
          .selectOption(process.env.VX_NIGHT ? "5" : "2");
        await act("Home");
      }
      await act("Play");
      await p.locator("#hud").waitFor({ state: "attached", timeout: 60000 });
      await p.evaluate(() => {
        window.qa.r.clock = 0;
      });
      await p.keyboard.down("w");
      await p.evaluate(() => window.step(14));
      await p.keyboard.up("w");
      const snap = await capture("race", 0, edition);
      const stats = await p.evaluate(() => ({
        cars: window.qa.r.all.length,
        v: window.qa.r.me.v,
      }));
      assert(stats.cars >= 8 && stats.v > 0, JSON.stringify(stats));
      console.log(edition, q, "chase", { ...snap.result, ...stats });
      await writeFile(
        `shots/px-${edition}-${q}-${process.env.VX_NIGHT ? "night-" : process.env.VX_DAY ? "day-" : ""}race.png`,
        Buffer.from(snap.shot, "base64"),
      );
      await act("Paused");
      await act("Garage");
      await act("Home");
    }
    assert.deepEqual(err, []);
    await p.close();
  }
} finally {
  await b.close();
}
