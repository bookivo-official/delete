import { open } from "./browser.mjs";
import assert from "node:assert/strict";
const { browser, p, act, frame, wait, shot } = await open(4173);
await p.setViewportSize({ width: 1120, height: 670 });
await wait(350);
await p.evaluate(() => {
  let connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (dest, ...args) {
    if (dest instanceof AudioDestinationNode) {
      let tap = this.context.createAnalyser();
      connect.call(this, tap);
      window.level = () => {
        let a = new Float32Array(tap.fftSize);
        tap.getFloatTimeDomainData(a);
        return Math.sqrt(a.reduce((s, v) => s + v * v, 0) / a.length);
      };
    }
    return connect.call(this, dest, ...args);
  };
});
await p.keyboard.press("Enter");
await frame(100);
await wait(350);
let rms = await p.evaluate(() => window.level?.());
console.log("engine and music RMS", rms);
await p.keyboard.press("m");
await frame(80);
await wait(600);
let muted = await p.evaluate(() => window.level?.());
console.log("muted RMS", muted);
await p.keyboard.press("Escape");
await act("Garage");
await p.context().setOffline(true);
for (let i = 0; i < 8; i++) {
  await shot("vehicle" + i);
  console.log(await p.locator("h2").textContent());
  await act("next");
}
await act("tab2");
await shot("tune");
await act("tab1");
await act("paint9");
await p.locator("[data-k=Spoiler]").selectOption("2");
await p.locator("[data-k=Stripes]").selectOption("1");
await p.locator("[data-k=Underglow]").selectOption("1");
await shot("custom");
await act("Home");
await shot("showroom-custom");
await act("Tracks");
await act("track3");
await act("Home");
await shot("showroom-custom");
await act("Play");
await p.keyboard.down("w");
for (let i = 0; i < 18; i++) await frame(500);
await shot("production-coast");
console.log("offline drive", await p.locator("#speed").innerText());
await browser.close();
assert.ok(rms > 0 && muted < rms * 0.01);
