import { open } from "./browser.mjs";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
const { p, browser, act, wait, shot } = await open(3000, false);
const errors = [];
p.on("pageerror", (e) => errors.push(e.message));
p.on("response", (r) => {
  if (r.status() >= 400) errors.push(r.url());
});
p.on("console", (m) => {
  if (m.type() === "error" || m.text().includes("fallback"))
    errors.push(m.text().slice(0, 110) + " " + m.location().url.slice(0, 130));
});
const ready = (sel) => p.waitForSelector(sel, { timeout: 90000 });
const select = (k, v) =>
  p.evaluate(
    ([k, v]) => {
      let el = document.querySelector('[data-k="' + k + '"]');
      el.value = v;
      el.dispatchEvent(new Event("change", { bubbles: true }));
    },
    [k, v],
  );
try {
  await p.setViewportSize({ width: 960, height: 540 });
  await p.reload();
  assert.match(await p.title(),/Velocity X 2[.]0/);
  await ready("[data-a=Play]");
  console.log(
    "ready ms",
    await p.evaluate(() => performance.now()),
    browser.version(),
  );
  for (let quality of [0, 3]) {
    await act("Settings");
    await select("Quality", quality);
    await select("Touch", 1);
    await act("Home");
    await act("Play");
    await ready("#hud");
    await p.keyboard.down("w");
    const result = await p.evaluate(async () => {
      const times = [],
        start = performance.now();
      do {
        await new Promise(requestAnimationFrame);
        times.push(performance.now());
      } while (performance.now() - start < 12000 || times.length < 5);
      return {
        samples: times.length,
        fps: (1000 * (times.length - 1)) / (times.at(-1) - times[0]),
        intervals: times
          .slice(1)
          .map((v, i) => Math.round(v - times[i]))
          .sort((a, b) => a - b)
          .filter((_, i, a) =>
            [0, Math.floor(a.length / 2), a.length - 1].includes(i),
          ),
        size: [scene.width, scene.height],
        speed: document.querySelector("#speed").innerText,
        heap: performance.memory?.usedJSHeapSize,
      };
    });
    console.log(quality, result);
    await p.keyboard.up("w");
    await shot("prod" + quality);
    await act("Paused");
    await act("Play");
    await ready("#hud");
    await act("Paused");
    await act("Home");
  }
  const server = createServer((req, res) => {
    res.setHeader("Content-Type", "text/html");
    res.end(readFileSync("Velocity-X.html"));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    await p.goto("http://127.0.0.1:" + server.address().port);
  } finally {
    server.close();
  }
  await ready("[data-a=Play]");
  await act("Play");
  await ready("#hud");
  await wait(1200);
  console.log("offline HUD", await p.locator("#hud").count(), "errors", errors);
  assert.equal(errors.length, 0);
} finally {
  await browser.close();
}
