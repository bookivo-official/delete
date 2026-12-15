import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
  ],
});
try {
  const p = await browser.newPage({ viewport: { width: 1100, height: 720 } });
  p.on("pageerror", (e) => console.log(e.message));
  p.on("response", (r) => {
    if (r.status() >= 400) console.log(r.status(), r.url());
  });
  await p.addInitScript(() => {
    let frames = [];
    window.requestAnimationFrame = (f) => frames.push(f);
    window.tick = () => frames.splice(0).forEach((f) => f(performance.now()));
  });
  await p.goto(process.argv[2] || "http://localhost:3000/");
  console.log(p.url(), await p.title());
  await p.waitForFunction(
    () => !!document.querySelector("[data-a=Garage]"),
    null,
    { polling: 200, timeout: 45000 },
  );
  const list = await p.evaluate(() => {
    document.querySelector("[data-a=Garage]").click();
    const names = [];
    for (let i = 0; i < 25; i++) {
      const e = document.querySelector("[data-k=Vehicle]");
      if (e.options.length !== 25) throw Error("Missing cars");
      e.value = i;
      e.dispatchEvent(new Event("change", { bubbles: true }));
      names.push(document.querySelector(".garage h2").textContent);
    }
    window.tick();
    return names;
  });
  assert.equal(new Set(list).size, 25);
  console.log(list);
  await p.waitForTimeout(1200);
  await p.screenshot({ path: "/tmp/garage25.jpg" });
  await p.evaluate(() => document.querySelector("[data-a=Test]").click());
  await p.waitForFunction(() => !!document.querySelector("#hud"), null, {
    polling: 150,
    timeout: 45000,
  });
  console.log("Test drive loaded");
} finally {
  await browser.close();
}
