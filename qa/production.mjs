import { open } from "./browser.mjs";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
let { p, browser, act, shot, wait, frame } = await open(4173, false);
let errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
await p.setViewportSize({ width: 960, height: 540 });
await act("Settings");
await p.locator("[data-k=Quality]").selectOption("0");
await p.evaluate(() => {
  let e = document.querySelector("[data-range=Scale]");
  e.value = "75";
  e.dispatchEvent(new Event("input", { bubbles: true }));
});
await act("Home");
await act("Play");
await p.keyboard.down("w");
let result = await p.evaluate(async () => {
  let samples = [],
    start = performance.now();
  while (performance.now() - start < 14000) {
    await new Promise(requestAnimationFrame);
    samples.push(performance.now());
  }
  let dt = samples.at(-1) - samples[0];
  return {
    frames: samples.length,
    seconds: dt / 1000,
    fps: (1000 * (samples.length - 1)) / dt,
    hud: document.body.innerText,
    size: [scene.width, scene.height],
  };
});
console.log(result);
await p.keyboard.up("w");
await p.keyboard.press("Escape");
await wait(350);
await p.evaluate(() => document.querySelector("[data-a=Resume]")?.click());
await p.keyboard.down("w");
await shot("production");
await p.keyboard.up("w");
let server = createServer((req, res) => {
  res.setHeader("Content-Type", "text/html");
  res.end(readFileSync("Velocity-X.html"));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
await p.goto("http://127.0.0.1:" + server.address().port);
server.close();
await wait(1600);
assert.ok(await p.locator("[data-a=Play]").count());
await act("Play");
await wait(800);
assert.ok(await p.locator("#hud").count());
console.log("offline HUD visible", errors);
assert.equal(errors.length, 0);
await browser.close();
