import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "node:fs";
const b = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
  ],
});
const p = await b.newPage({ viewport: { width: 860, height: 476 } });
p.on("pageerror", (e) => console.log(e.message));
p.on("console", (m) => {
  if (m.type() === "error" || m.text().includes("fallback"))
    console.log(m.text().slice(0, 180));
});
const out = "shots/" + process.argv[2];
mkdirSync(out, { recursive: true });
try {
  await p.addInitScript(() => {
    let frames = [],
      now = 0;
    window.requestAnimationFrame = (f) => frames.push(f);
    window.tick = () => {
      now += 50;
      frames.splice(0).forEach((f) => f(now));
    };
  });
  await p.goto("http://localhost:4251/");
  await p.waitForFunction(
    () => !!document.querySelector("[data-a=Garage]"),
    null,
    { polling: 150, timeout: 60000 },
  );
  await p.evaluate(() => document.querySelector("[data-a=Garage]").click());
  for (const id of process.argv.slice(3).map(Number)) {
    await p.evaluate((id) => {
      const e = document.querySelector("[data-k=Vehicle]");
      e.value = id;
      e.dispatchEvent(new Event("change", { bubbles: true }));
    }, id);
    await p.waitForFunction(
      (id) =>
        window.vxGarageModel?.userData.carId === id &&
        window.vxGarageModel?.getObjectByName("Blender fleet body"),
      id,
      { polling: 100 },
    );
    for (let [angle, name] of [
      [0.7, "front"],
      [2.52, "rear"],
    ]) {
      let raw = await p.evaluate((angle) => {
        window.tick();
        let { renderer, room, camera: c } = window.vxGarageProbe;
        c.clearViewOffset();
        c.fov = 32;
        c.position.set(6.65 * Math.sin(angle), 1.74, 6.65 * Math.cos(angle));
        c.lookAt(0, 0.78, 0);
        c.updateProjectionMatrix();
        renderer.render(room, c);
        return renderer.domElement.toDataURL("image/jpeg", 0.96).split(",")[1];
      }, angle);
      writeFileSync(out + "/" + id + name + ".jpg", Buffer.from(raw, "base64"));
    }
    console.log(id);
  }
} finally {
  await b.close();
}
