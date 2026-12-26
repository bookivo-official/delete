import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
mkdirSync("shots", { recursive: true });
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
  ],
});
try {
  const p = await b.newPage({ viewport: { width: 1040, height: 600 } });
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 200));
  });
  await p.addInitScript(() => {
    let queue = [],
      n = 0;
    window.requestAnimationFrame = (f) => queue.push(f);
    window.tick = () => {
      n += 100;
      queue.splice(0).forEach((f) => f(n));
    };
  });
  await p.goto(process.env.VX_DEV || "http://localhost:4251/");
  const click = async (s) =>
    p
      .locator(s)
      .first()
      .evaluate((el) => el.click());
  const go = (a) => click('[data-a="' + a + '"]');
  const frame = async (name) => {
    await p.evaluate(() => tick());
    await p.screenshot({ path: "shots/" + name + ".jpg", quality: 92 });
  };
  await p.waitForSelector("[data-a=Garage]", {
    state: "attached",
    timeout: 60000,
  });
  await frame("vxhome");
  await p.setViewportSize({ width: 390, height: 844 });
  await frame("vxmobile");
  await p.setViewportSize({ width: 1040, height: 600 });
  await click("summary");
  await p.evaluate(() => {
    window.calls = [];
    window.YT = {
      Player: class {
        constructor(el, { events }) {
          this.events = events;
          this.state = -1;
          events.onReady({ target: this });
        }
        getPlayerState() {
          return this.state;
        }
        change(data) {
          this.state = data;
          this.events.onStateChange({ target: this, data });
        }
        playVideo() {
          this.change(1);
        }
        pauseVideo() {
          this.change(2);
        }
        previousVideo() {
          calls.push("prev");
        }
        nextVideo() {
          calls.push("next");
        }
        setLoop(x) {
          calls.push(x);
        }
        destroy() {}
      },
    };
  });
  await p.route("https://www.youtube.com/embed/**", (route) =>
    route.fulfill({ body: "", contentType: "text/html" }),
  );
  for (const [link, path] of [
    ["https://youtu.be/XO8wew38VM8", "XO8wew38VM8"],
    [
      "https://www.youtube.com/playlist?list=PL123456",
      "videoseries?list=PL123456",
    ],
  ]) {
    await p.locator("#vx-url").fill(link);
    await click("#vx-stream button");
    assert(
      (await p.locator("#vx-frame iframe").getAttribute("src")).includes(
        "/embed/" + path,
      ),
    );
  }
  await click("#vx-online-play");
  assert.equal(
    await p.locator("#vx-online-play").getAttribute("aria-label"),
    "Pause",
  );
  await click("#vx-online-play");
  await click("#vx-online-prev");
  await click("#vx-online-next");
  await click("#vx-online-loop");
  assert.deepEqual(await p.evaluate(() => window.calls), [
    "prev",
    "next",
    true,
  ]);
  await click("#vx-online-play");
  const original = await p.locator("#vx-frame iframe").elementHandle();
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [1040, 600],
  ]) {
    await p.setViewportSize({ width, height });
    await click("#vx-online-video-toggle");
    const box = await original.boundingBox();
    assert(box.width === 200 && box.height === 200);
    assert(await p.locator(".mini summary svg").isVisible());
    await click("summary");
    assert(
      await original.evaluate(
        (el) => el === document.querySelector("#vx-frame iframe"),
      ),
    );
    assert.equal(
      await p.locator("#vx-online-play").getAttribute("aria-label"),
      "Pause",
    );
  }
  console.log("YouTube simulated controls and mini player passed");
  await click("#vx-lib");
  assert.equal(await p.locator("#vx-list option").count(), 17);
  await click("#vx-play");
  const wait = () =>
    p.waitForFunction(
      () => {
        let v = document.querySelector("video");
        return !v.paused && v.currentTime > 0.05;
      },
      null,
      { polling: 100, timeout: 10000 },
    );
  await wait();
  await frame("vxmusic");
  await click("#vx-video-toggle");
  const time = await p.evaluate(
    () => document.querySelector("video").currentTime,
  );
  await p.waitForFunction(
    (t) => document.querySelector("video").currentTime > t + 0.15,
    time,
    { polling: 100, timeout: 4000 },
  );
  await click("summary");
  await click("#vx-play");
  assert(await p.locator("video").evaluate((v) => v.paused));
  await click("#vx-loop");
  assert(await p.locator("video").evaluate((v) => v.loop));
  await click("#vx-loop");
  for (let i of [17, ...Array.from({ length: 17 }, (_, i) => i + 1), 1]) {
    await click(
      i === 17 && (await p.locator("#vx-track").textContent()) === "01 / 17"
        ? "#vx-prev"
        : "#vx-next",
    );
    await wait();
    assert(
      (await p.locator("video").evaluate((v) => v.currentSrc)).endsWith(
        "video" + i + ".mp4",
      ),
    );
  }
  console.log("MP4 controls passed");
  await click("#vx-play");
  await click("summary");
  await go("Mode");
  await go("mode3");
  await go("Home");
  await go("Play");
  await p.waitForSelector("#hud", { state: "attached", timeout: 90000 });
  await frame("vxroad");
  if (!process.env.VX_DEV) {
    await p.evaluate(() => {
      qa.r.clock = 3;
      qa.r.me.s = 199;
      qa.r.me.x = 2.85;
      qa.update(0.1, { gas: true, steer: 0 });
    });
    await frame("vxlog");
    assert.equal(await p.evaluate(() => qa.r.t.len), 15000);
    assert.match(await p.locator("#notice").innerText(), /pass left/i);
    await p.evaluate(() => {
      qa.r.me.s = 229;
      qa.r.me.v = 40;
      qa.update(0.6, { gas: true, steer: 0 });
    });
    assert(await p.evaluate(() => qa.r.hits > 0 && qa.r.me.s < 245));
    await p.evaluate(() => {
      qa.r.me.s = 4000;
      qa.r.me.x = -3;
      qa.r.me.v = 48;
      qa.update(0.1, { gas: true, steer: 0 });
    });
    await frame("vxfour");
    assert.match(await p.locator("#position").innerText(), /amber grove/i);
    await go("Paused");
    await go("Home");
    await go("Mode");
    await go("mode1");
    const choose = async (k, v) =>
      p.locator("[data-k=" + k + "]").evaluate((e, v) => {
        e.value = v;
        e.dispatchEvent(new Event("change", { bubbles: true }));
      }, v);
    await choose("AutoCircuit", 1);
    await choose("Weather", 3);
    await go("Home");
    await go("Play");
    await p.waitForSelector("#hud", { state: "attached", timeout: 90000 });
    await frame("vxrain");
    await p.evaluate(() => {
      const r = qa.r;
      r.clock = 160;
      r.me.cp = 2;
      r.me.s = r.t.len - 1;
      r.me.v = 40;
      qa.update(0.1, { gas: true, steer: 0 });
    });
    assert.match(
      await p.locator("[data-a=Play]").innerText(),
      /Midnight Neon City/i,
    );
    assert.equal(await p.locator("#stop-advance").count(), 1);
    await p.waitForSelector("#hud", { state: "attached", timeout: 90000 });
    assert.equal(await p.evaluate(() => qa.r.track), 0);
    console.log(
      "Wildwood, log contact, region and automatic next circuit passed",
    );
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
