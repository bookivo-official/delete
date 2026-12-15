import { open } from "./browser.mjs";
const { browser, p, shot, act, frame, wait } = await open(3001);
try {
  await p.waitForSelector("[data-a=Play]", { timeout: 45000 });
  await shot("home2");
  await act("Garage");
  for (let n of [8, 11, 16, 17, 18, 0, 9]) {
    await p.evaluate((n) => {
      let e = document.querySelector("[data-k=Category]");
      e.value = 0;
      e.dispatchEvent(new Event("change", { bubbles: true }));
      let id = qa.p.car;
      while (id !== n) {
        document.querySelector("[data-a=next]").click();
        id = (id + 1) % 25;
      }
    }, n);
    await shot("car" + n);
  }
  await act("Home");
  for (let [id, weather, mode] of [
    [2, 0, 0],
    [6, 5, 3],
    [3, 0, 1],
    [0, 3, 2],
    [1, 0, 1],
    [5, 0, 0],
    [4, 2, 3],
  ]) {
    await act("Tracks");
    await act("track" + id);
    await p.evaluate((v) => {
      let e = document.querySelector("[data-k=Weather]");
      e.value = v;
      e.dispatchEvent(new Event("change", { bubbles: true }));
    }, weather);
    await act("Home");
    await act("Mode");
    await act("mode" + mode);
    await act("Home");
    await act("Play");
    await p.waitForFunction(() => !!document.querySelector("#hud"), null, {
      polling: 100,
      timeout: 60000,
    });
    await p.evaluate(() =>
      qa.update(qa.r.mode === 3 ? 3 : 6, { gas: true, steer: 0 }),
    );
    await shot("world" + id);
    console.log(
      id,
      await p.evaluate(() => [qa.r.track, qa.r.me.v, qa.memory()]),
    );
    if (id === 3) {
      await p.evaluate(() => qa.update(140, { gas: true, steer: 0 }));
      await shot("results2");
    } else await act("Paused");
    await act("Home");
  }
} finally {
  await browser.close();
}
