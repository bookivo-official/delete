import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { chromium } from "playwright";
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/tmp/chromium",
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
await mkdir("shots", { recursive: true });
const modes = [
  ["prior", process.env.VX_BASE || "http://127.0.0.1:4220/"],
  ["upgrade", process.env.VX_DEV || "http://127.0.0.1:4221/"],
].filter(([k]) => !process.env.VX_ONLY || k === process.env.VX_ONLY);
try {
  for (const [key, url] of modes)
    for (const [route, q] of [
      [2, 3],
      [6, 3],
      [6, 0],
    ]) {
      const p = await b.newPage({ viewport: { width: 1024, height: 630 } });
      const errors = [],
        seen = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => {
        if (m.type() === "error" || /Using fallback for/.test(m.text()))
          errors.push(m.text());
      });
      p.on("response", (msg) => {
        if (msg.ok() && msg.url().includes("vx_forest_detail.glb"))
          seen.push(msg.url());
      });
      await p.addInitScript(() => {
        let frames = [],
          t = 0;
        window.requestAnimationFrame = (f) => frames.push(f);
        window.step = (n = 1) => {
          for (let i = 0; i < n; i++) {
            const all = frames;
            frames = [];
            t += 66;
            for (const f of all) f(t);
          }
        };
      });
      const act = async (n) => {
        const el = p.locator(`[data-a="${n}"]`).first();
        await el.waitFor({ state: "attached", timeout: 40000 });
        await el.evaluate((e) => e.click());
      };
      await p.goto(url);
      await act("Settings");
      await p.locator("[data-k=Quality]").selectOption(q + "");
      await act("Home");
      await act("Tracks");
      await act("track" + route);
      await act("Home");
      await act("Mode");
      await act("mode3");
      await act("Home");
      await act("Play");
      await p.locator("#hud").waitFor({ state: "attached", timeout: 60000 });
      const result = await p.evaluate(
        ({ route, q }) => {
          const r = window.qa.r;
          const s = route === 2 ? 171 : 188;
          r.me.s = s;
          window.step(4);
          const { camera: c, renderer, scene } = window.vxWildlifeCamera;
          const scores = { masked: 0, tiled: 0 };
          const mats = new Set();
          const desired = r.t.world(s, 0);
          const candidates = new Map();
          scene.traverse((o) => {
            if (o.name.startsWith("Blender forest near") && o.material.map) {
              mats.add(o.material);
            }
            if (!o.name.startsWith("Blender forest LOD")) return;
            const center = o.userData.treeBand.center;
            const distance = center.distanceTo(desired);
            if (distance < 38 && distance > 14) candidates.set(center, o);
          });
          for (const m of mats) {
            if (m.alphaTest) scores.masked++;
            else scores.tiled++;
          }
          const choices = [...candidates.entries()].sort(
            ([a], [b]) => a.distanceTo(desired) - b.distanceTo(desired),
          );
          if (!choices.length)
            throw Error("No matching tree stance at fixed route marker");
          const [center, tree] = choices[0];
          // Both game revisions use the same tree positions; same camera and view.
          const sight = desired.clone().sub(center);
          sight.y = 0;
          sight.normalize();
          const close = c.clone();
          close.fov = 54;
          close.position.copy(center).addScaledVector(sight, 13);
          close.position.y = center.y + 3.4;
          close.lookAt(
            center
              .clone()
              .addScaledVector(sight, -1.5)
              .setY(center.y + 6.2),
          );
          close.updateProjectionMatrix();
          // Ensure the selected real tree uses its normal High near LOD.
          if (q >= 2)
            scene.traverse((o) => {
              const band = o.userData.treeBand;
              if (!band) return;
              const d = band.center.distanceTo(close.position);
              o.visible =
                d < 130 && band.phase === (d < 32 ? 0 : d < 65 ? 1 : 2);
            });
          renderer.render(scene, close);
          const treeFrame = renderer.domElement
            .toDataURL("image/jpeg", 0.93)
            .split(",")[1];
          const hill = c.clone();
          const mountain = scene.getObjectByName(
            "Blender " + (route === 2 ? "alpine" : "himalaya") + " mountain",
          );
          const ref = r.t.world(route === 2 ? 374 : 340, route === 2 ? 65 : 72);
          const positions = mountain.geometry.attributes.position;
          let near = Infinity,
            index = 0;
          for (let j = 0; j < positions.count; j++) {
            const score =
              (positions.getX(j) - ref.x) ** 2 +
              (positions.getZ(j) - ref.z) ** 2;
            if (score < near) {
              near = score;
              index = j;
            }
          }
          const target = ref
            .clone()
            .set(
              positions.getX(index),
              positions.getY(index),
              positions.getZ(index),
            );
          const road = r.t.world(route === 2 ? 374 : 340, 0);
          const inward = road.clone().sub(target);
          inward.y = 0;
          inward.normalize();
          const eye = target.clone().addScaledVector(inward, 24);
          eye.y = Math.max(road.y + 13, target.y + 8);
          hill.position.copy(eye);
          hill.lookAt(target);
          hill.fov = 52;
          hill.updateProjectionMatrix();
          renderer.render(scene, hill);
          const hillFrame = renderer.domElement
            .toDataURL("image/jpeg", 0.93)
            .split(",")[1];
          return {
            tree: treeFrame,
            hill: hillFrame,
            scores,
            camera: close.position.toArray(),
            center: center.toArray(),
            name: tree.name,
            terrain: !!scene.getObjectByName(
              "Blender " + (route === 2 ? "alpine" : "himalaya") + " mountain",
            ),
          };
        },
        { route, q },
      );
      assert(result.terrain, "actual Blender terrain active");
      assert.deepEqual(errors, []);
      if (key === "upgrade") {
        assert.equal(seen.length, q >= 2 ? 1 : 0);
        if (q >= 2)
          assert(
            result.scores.masked >= 5 && result.scores.tiled >= 5,
            JSON.stringify(result.scores),
          );
      }
      for (const file of ["tree", "hill"]) {
        const jpg = result[file];
        delete result[file];
        assert(jpg.length > 12000);
        await writeFile(
          `shots/realism-final-${key}-${route}-${q}-${file}.jpg`,
          Buffer.from(jpg, "base64"),
        );
      }
      console.log({ key, route, q, ...result });
      await p.close();
    }
} finally {
  await b.close();
}
