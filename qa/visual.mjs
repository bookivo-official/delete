import { open } from "./browser.mjs";
let { browser, p, act, shot, frame, wait } = await open();
await shot("home");
await act("Garage");
await shot("garage");
await p.setViewportSize({ width: 390, height: 844 });
await frame();
await wait(250);
await shot("phoneGarage");
await act("Home");
await shot("phone");
await p.setViewportSize({ width: 1160, height: 680 });
await p.evaluate(() => {
  qa.p.settings.Scale = 78;
  qa.p.settings.Quality = 1;
  dispatchEvent(new Event("resize"));
});
for (let a of [
  "Career",
  "Records",
  "Settings",
  "Controls",
  "Credits",
  "How to play",
  "Mode",
  "Tracks",
]) {
  await act(a);
  await shot(a.replaceAll(" ", ""));
  if (a !== "Settings") {
    await act("Home");
    if (a === "Controls") await act("Home");
  }
}
for (let i = 0; i < 5; i++) {
  await act("Tracks");
  await act("track" + i);
  await act("Home");
  await act("Mode");
  await act("mode" + [0, 1, 2, 1, 2][i]);
  await act("Home");
  await act("Play");
  await p.evaluate(
    (i) => qa.update([6.25, 9, 7, 9, 8][i], { gas: true, steer: 0 }),
    i,
  );
  if (i === 2 || i === 4)
    await p.evaluate(() =>
      qa.update(0.43, { gas: true, steer: -1, hand: true }),
    );
  await shot(["circuit", "desert", "drift", "coast", "industrial"][i]);
  if (i === 0) {
    for (let j = 1; j <= 4; j++) {
      await act("Cam");
      await shot("cam" + j);
    }
    await act("Paused");
    await shot("paused");
    await act("Resume");
  }
  console.log(i, await p.evaluate(() => [qa.r.track, qa.r.me.s, qa.memory()]));
  await p.evaluate(() => {
    let r = qa.r;
    for (let n = 0; n < 1000 && !r.done; n++) {
      let c = r.me,
        k = r.t.curveAt(c.s + 8);
      qa.update(0.12, {
        gas: true,
        steer: Math.max(
          -1,
          Math.min(
            1,
            -c.x * 0.25 -
              c.side * 0.11 -
              (k * c.v * c.v) / 115 +
              (r.mode === 2 ? 0.95 * Math.sin(r.clock * 2.3) : 0),
          ),
        ),
        hand: r.mode === 2 && Math.sin(r.clock * 2.3) > 0.15,
      });
    }
  });
  await shot("end" + i);
  await act("Home");
}
await browser.close();
