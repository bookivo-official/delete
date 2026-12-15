import * as T from "three";
import { track } from "../src/track.js";
import { environment } from "../src/world.js";
import { prepare } from "../src/assets.js";
import { defaults } from "../src/data.js";
export async function forestPreview(id, q) {
  await prepare(id, () => {});
  window.vxForestRenderer ??= new T.WebGLRenderer({ antialias: true });
  const renderer = window.vxForestRenderer;
  renderer.setSize(850, 500);
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.domElement.style.cssText =
    "position:fixed;inset:0;z-index:100000;width:100%;height:100%;";
  if (!renderer.domElement.isConnected)
    document.body.appendChild(renderer.domElement);
  const t = track(id),
    cfg = { ...defaults().settings, Quality: q };
  const env = environment(t, cfg, { Time: 2, Weather: 0 });
  const site = env.scene.userData.forestTest;
  if (!site) throw new Error("Missing registered forest");
  const cam = new T.PerspectiveCamera(54, 850 / 500, 0.05, 2750);
  const choose = (arr) => arr.find((x) => x.s > 10 && x.s < 135) || arr[0];
  const run = (kind, n = 80) => {
    const s =
      kind === "bird"
        ? choose(site.birds)
        : kind === "monkey"
          ? choose(site.monkeys)
          : site.leaves.find((x) => x.s > 10 && x.s < 130) || site.leaves[0];
    if (!s) throw new Error("Missing " + kind + " stop");
    const pos = s.a || s.p;
    const focus = s.b
      ? pos.clone().lerp(s.b, 0.25)
      : pos.clone().add(new T.Vector3(0, s.height * 0.45, 0));
    cam.position.copy(t.world(s.s - 15, s.side * 0.9, 5.7));
    cam.lookAt(focus);
    cam.updateMatrixWorld(true);
    const r = { clock: 0, me: { s: s.s - 15, x: 0 } };
    const samples = [];
    for (let i = 0; i < n; i++) {
      r.clock += 0.05;
      env.update(cam, r, 0.05);
      if (i % 2) continue;
      const object =
        kind === "leaf"
          ? env.scene.getObjectByName("Wind-blown leaves")
          : env.scene.children.find(
              (o) =>
                o.visible &&
                new RegExp(
                  kind === "bird" ? "forest-bird" : "mac(aque)?|monkey",
                  "i",
                ).test(o.name),
            );
      if (!object || !object.visible) continue;
      if (kind === "leaf") {
        if (object.count > 0)
          samples.push(Array.from(object.instanceMatrix.array.slice(12, 15)));
      } else samples.push(object.position.toArray());
    }
    renderer.render(env.scene, cam);
    return {
      samples: samples.length,
      poses: new Set(samples.map((x) => x.map((v) => v.toFixed(2)).join(",")))
        .size,
    };
  };
  const birds = run("bird", 150),
    monkeys = id === 6 ? run("monkey", 200) : null,
    leaves = run("leaf", 45);
  return {
    birds,
    monkeys,
    leaves,
    sites: [site.birds.length, site.monkeys.length, site.leaves.length],
  };
}
