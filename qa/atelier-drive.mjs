import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/usr/bin/chromium",
  args: [
    "--no-sandbox",
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
  ],
});
try {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 620 },
  });
  const failures = [],
    models = new Set();
  page.on("pageerror", (e) => failures.push(e.message));
  page.on("response", (r) => {
    if (!r.ok() && r.status() >= 400) failures.push(r.url());
    if (r.ok() && r.url().includes("atelier3"))
      models.add(r.url().split("/").pop().split("?")[0]);
  });
  page.setDefaultTimeout(120000);
  await page.goto(process.env.VX_URL || "http://localhost:3000/");
  const click = (a) =>
    page
      .locator('[data-a="' + a + '"]')
      .first()
      .evaluate((el) => el.click());
  await click("Garage");
  const vehicle = page.locator("[data-k=Vehicle]");
  assert.equal(await vehicle.locator("option").count(), 26);
  await vehicle.selectOption("8");
  await click("Test");
  await page.waitForSelector("#hud");
  await page.keyboard.down("w");
  await page.waitForFunction(
    () =>
      parseInt(
        document.querySelector("#speed").innerText.match(/(\d+)\s*KM/i)?.[1],
      ) >= 55,
  );
  await page.screenshot({ path: process.env.VX_SHOT || "screenshots/atelier/drive.jpg", quality: 94 });
  await page.keyboard.up("w");
  assert.ok(models.has("vx_car_08.glb"));
  assert.deepEqual(failures, []);
  console.log(
    "Solstice test drive",
    await page.locator("#speed").innerText(),
    models,
  );
} finally {
  await browser.close();
}
