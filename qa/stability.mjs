import { open } from "./browser.mjs";
import assert from "node:assert/strict";
const { p, browser, act, wait, shot, frame } = await open(3001);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const ready = (sel) =>
  p.waitForFunction((sel) => !!document.querySelector(sel), sel, {
    polling: 100,
    timeout: 60000,
  });
const select = (k, v) =>
  p.evaluate(
    ([k, v]) => {
      let el = document.querySelector('[data-k="' + k + '"]');
      el.value = v;
      el.dispatchEvent(new Event("change", { bubbles: true }));
    },
    [k, v],
  );
const size = async (width, height) => {
  await p.setViewportSize({ width, height });
  await wait(250);
  await frame(250);
};
try {
  await ready("[data-a=Play]");
  await size(390, 844);
  await wait(1100);
  await frame(120);
  await wait(900);
  await frame(120);
  await shot("phone");
  await act("Garage");
  await shot("phoneGarage");
  await act("Home");
  await size(844, 390);
  await act("Settings");
  await act("Controls");
  await shot("bindings");
  await act("Home");
  await act("Settings");
  await select("Touch", 1);
  await select("Quality", 1);
  await act("Home");
  await act("Mode");
  await act("mode1");
  await act("Home");
  await act("Play");
  await ready("#hud");
  await p.evaluate(() => qa.update(3.2, { gas: false, steer: 0 }));
  const b = await p.locator("[data-key=KeyW]").boundingBox();
  await p.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await p.mouse.down();
  await frame(460);
  await shot("touch");
  assert(await p.evaluate(() => qa.r.me.v > 2));
  await p.mouse.up();
  await p.evaluate(() => qa.update(140, { gas: true, steer: 0 }));
  const before = await p.evaluate(() => JSON.stringify(qa.p));
  await act("Replay");
  await frame(150);
  await shot("chase");
  await act("Angle");
  await act("Slow");
  await frame(300);
  await shot("trackside");
  await act("Angle");
  await frame(400);
  await shot("orbit");
  await act("Results");
  assert.equal(await p.evaluate(() => JSON.stringify(qa.p)), before);
  await act("Home");
  await size(1120, 630);
  await act("Settings");
  await select("Touch", 0);
  await select("Quality", 2);
  await act("Home");
  await act("Mode");
  await act("mode3");
  await act("Home");
  for (let id of [3, 2, 2, 2, 2, 2]) {
    await act("Tracks");
    await act("track" + id);
    await select("Time", id === 3 ? 4 : 2);
    await act("Home");
    await act("Play");
    await ready("#hud");
    await p.evaluate(() => qa.update(4.7, { gas: true, steer: 0 }));
    await frame(120);
    console.log(
      "memory",
      id,
      await p.evaluate(() => [qa.memory(), performance.memory?.usedJSHeapSize]),
    );
    if (id === 3) await shot("world3sunset");
    await act("Paused");
    await act("Home");
  }
  console.log("errors", errors);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
