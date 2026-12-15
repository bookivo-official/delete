import { open } from "./browser.mjs";
import assert from "node:assert/strict";
let { browser, p, act, shot, wait, frame } = await open();
let state = () =>
  p.evaluate(() => ({
    car: qa.p.car,
    owned: qa.p.owned,
    cash: qa.p.cash,
    paint: qa.p.styles[0].paint,
    xp: qa.p.xp,
    engine: qa.p.styles[0].u[0],
    geometry: qa.memory(),
    page: qa.page,
    race: qa.r?.clock,
  }));
await p.evaluate(() => {
  qa.p.settings.Quality = 0;
  qa.p.settings.Scale = 60;
  qa.p.settings.Touch = 1;
  dispatchEvent(new Event("resize"));
});
await act("Garage");
await act("tab1");
await act("paint2");
await act("tab2");
await act("tune0");
assert.equal((await state()).cash, 1050);
await act("Home");
await act("Mode");
await act("mode1");
await act("Home");
await act("Play");
await frame(500);
await p.keyboard.down("w");
for (let i = 0; i < 9; i++) await frame(500);
await p.keyboard.up("w");
assert.ok(await p.evaluate(() => qa.r.me.v > 5));
await p.keyboard.press("Escape");
let pause = await state();
await frame(350);
assert.equal((await state()).race, pause.race);
await act("Resume");
await p.evaluate(() => qa.update(130, { gas: true, steer: 0 }));
assert.equal((await state()).page, "Results");
await act("Play");
assert.ok(await p.evaluate(() => qa.r.ghost?.length > 0));
await act("Paused");
await act("Garage");
await act("next");
await act("Select");
console.log("purchase", await state());
assert.equal((await state()).car, 1);
await p.reload();
await wait(1300);
let saved = await state();
assert.ok(
  saved.xp > 0 && saved.engine === 1 && saved.paint === 2 && saved.car === 1,
);
console.log("reload", saved);
await p.setViewportSize({ width: 390, height: 844 });
await wait(300);
await frame();
await act("Garage");
await shot("phoneGarage");
await act("Home");
await shot("phone");
await p.setViewportSize({ width: 844, height: 390 });
await wait(300);
await frame();
await act("Play");
await frame();
await p.evaluate(() => qa.update(6, { gas: true, steer: 0 }));
await shot("touch");
for (let i = 0; i < 6; i++) {
  await act("Paused");
  await act("Play");
  await frame(150);
  console.log(i, await state());
}
await p.evaluate(() => dispatchEvent(new Event("blur")));
assert.equal((await state()).page, "Paused");
await act("Home");
await frame();
console.log("home", await state());
await browser.close();
