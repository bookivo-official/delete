import { open } from "./browser.mjs";
import assert from "node:assert/strict";
const { p, browser, act, frame, shot, wait } = await open(3001);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
const ready = (sel) =>
  p.waitForFunction((sel) => !!document.querySelector(sel), sel, {
    polling: 100,
    timeout: 45000,
  });
const press = (k) => p.keyboard.press(k);
try {
  await p.addInitScript(() => {
    const Native = AudioContext;
    window.AudioContext = class extends Native {
      constructor() {
        super();
        window.contexts = (window.contexts || 0) + 1;
      }
      createBufferSource() {
        let n = super.createBufferSource();
        (window.nodes ??= []).push(n);
        return n;
      }
    };
  });
  await p.setViewportSize({ width: 900, height: 520 });
  await p.reload();
  await ready("[data-a=Play]");
  for (const screen of [
    "Career",
    "Records",
    "How to play",
    "Credits",
    "Settings",
    "Mode",
    "Tracks",
  ]) {
    await act(screen);
    await shot("panel" + screen.replaceAll(" ", ""));
    await act("Home");
  }
  await act("Tracks");
  await act("track0");
  await act("Home");
  await act("Settings");
  await p.evaluate(() => {
    let e = document.querySelector("[data-k=Quality]");
    e.value = 0;
    e.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await act("Home");
  await act("Garage");
  await act("tab1");
  await act("paint5");
  await shot("paint");
  await act("tab2");
  await act("tune0");
  await shot("tune");
  for (let i = 0; i < 25; i++) {
    if (i) await act("next");
    await act("Test");
    await ready("#hud");
    await p.keyboard.down("w");
    await frame(160);
    await p.keyboard.up("w");
    const info = await p.evaluate(() => {
      let w = qa.r.me.v;
      qa.update(4, { gas: true, steer: 0 });
      return [qa.r.me.id, w, qa.r.me.v, qa.r.me.gear, qa.r.me.rpm, qa.r.mode];
    });
    assert.equal(info[0], (8 + i) % 25);
    assert(info[1] > 0 && info[2] > 15 && info[5] === 3);
    await frame(40);
    console.log("drive", info, await p.evaluate(() => qa.memory()));
    if (!i) {
      await wait(550);
      const audio = () =>
        p.evaluate(() => [
          contexts,
          nodes.filter((n) => n.loop).map((n) => n.playbackRate.value),
        ]);
      console.log("acceleration", await audio());
      for (let j = 1; j <= 5; j++) {
        await press("c");
        await frame(340);
        await shot("cam" + j);
        assert.equal(await p.evaluate(() => qa.view), j % 5);
      }
      await press("r");
      assert.equal(await p.evaluate(() => qa.r.me.v), 0);
      await frame(400);
      await wait(400);
      console.log("idle", await audio());
      await press("p");
      await shot("photo");
      const [file] = await Promise.all([
        p.waitForEvent("download"),
        act("Capture"),
      ]);
      assert.equal(await file.failure(), null);
      await press("Escape");
      await shot("pause2");
      await act("Resume");
      await p.evaluate(() => qa.update(600, { gas: true, steer: 0 }));
      assert.equal(await p.evaluate(() => qa.page), "Race");
    }
    await act("Paused");
    await act("Garage");
  }
  console.log(
    "audio",
    await p.evaluate(() => [contexts, nodes.filter((n) => n.loop).length]),
  );
  await act("Home");
  for (let m of [0, 1, 2]) {
    await act("Mode");
    await act("mode" + m);
    await act("Home");
    await act("Play");
    await ready("#hud");
    await p.evaluate(() => {
      for (let i = 0; i < 2000 && !qa.r.done; i++)
        qa.update(0.1, {
          steer: qa.r.mode === 2 ? Math.sin(i * 0.25) : 0,
          gas: true,
          hand: qa.r.mode === 2 && i % 12 < 5,
        });
    });
    console.log(
      "finish",
      await p.evaluate(() => [
        qa.page,
        qa.r.me.cp,
        qa.r.score,
        qa.r.all.map((c) => Math.round(c.s)),
      ]),
    );
    assert.equal(await p.evaluate(() => qa.page), "Results");
    await shot("end" + m);
    await act("Home");
  }
  await p.reload();
  await ready("[data-a=Play]");
  assert.deepEqual(
    await p.evaluate(() => [
      qa.p.styles[8].paint,
      qa.p.styles[8].u[0],
      qa.p.history.length,
    ]),
    [5, 1, 3],
  );
  await p.setViewportSize({ width: 390, height: 844 });
  await wait(150);
  await frame(100);
  await shot("phone");
  await act("Garage");
  await shot("phoneGarage");
  assert.deepEqual(errors, []);
  console.log("PASS");
} finally {
  await browser.close();
}
