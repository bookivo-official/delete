import { chromium } from "playwright";
export async function open(port = 3000, manual = true) {
  const browser = await chromium.launch({
    executablePath: "/usr/bin/chromium",
    args: [
      "--no-sandbox",
      "--enable-unsafe-swiftshader",
      "--ignore-gpu-blocklist",
      "--use-angle=swiftshader",
    ],
  });
  let p = await browser.newPage({ viewport: { width: 1366, height: 768 } });
  p.on("console", (m) => {
    if (["warning", "error"].includes(m.type()))
      console.log(m.text().slice(0, 400));
  });
  p.on("pageerror", (e) =>
    console.log("ERROR", e.message, e.stack?.slice(0, 400)),
  );
  p.on("requestfailed", (r) => console.log("FAIL", r.url()));
  if (manual)
    await p.addInitScript(() => {
      let queue = [],
        now = 0,
        raf = requestAnimationFrame;
      window.requestAnimationFrame = (f) => queue.push(f);
      window.frame = (dt = 32) => {
        now += dt;
        let callbacks = queue;
        queue = [];
        callbacks.forEach((f) => f(now));
      };
    });
  await p.goto("http://localhost:" + port);
  let frame = (dt) => p.evaluate((dt) => window.frame(dt), dt),
    act = (a) =>
      p.evaluate(
        (a) => document.querySelector('[data-a="' + a + '"]').click(),
        a,
      ),
    wait = (t) => p.waitForTimeout(t),
    click = (a) =>
      p
        .locator('[data-a="' + a + '"]')
        .first()
        .click({ timeout: 8000 }),
    shot = async (n) => {
      if (manual) await frame();
      await wait(380);
      await p.screenshot({ path: "shots/" + n + ".jpg", quality: 92 });
    };
  await wait(1900);
  return { browser, p, click, shot, wait, act, frame };
}
