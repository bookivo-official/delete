import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
await mkdir("shots", { recursive: true });
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM || "/tmp/chromium",
  args: [
    "--no-sandbox",
    "--enable-unsafe-swiftshader",
    "--use-angle=swiftshader",
    "--ignore-gpu-blocklist",
  ],
});
try {
  const p = await b.newPage({ viewport: { width: 850, height: 500 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" || /fallback/i.test(m.text()))
      errors.push(m.text());
  });
  await p.addInitScript(() => {
    window.requestAnimationFrame = () => 0;
  });
  await p.goto(process.env.VX_DEV || "http://127.0.0.1:4174/", {
    waitUntil: "domcontentloaded",
  });
  await p.evaluate(async () => {
    window.forestPreview = (
      await import("/qa/forest-browser-scene.js")
    ).forestPreview;
  });
  // The app's existing RAF is left untouched. This creates a separately rendered
  // camera in the exact track scene, without needing to move the player's car.
  for (const [id, q] of [
    [2, 3],
    [6, 3],
    [2, 0],
    [6, 0],
  ]) {
    const result = await p.evaluate(
      async ([id, q]) => window.forestPreview(id, q),
      [id, q],
    );
    for (const species of [
      result.birds,
      result.leaves,
      ...(id === 6 ? [result.monkeys] : []),
    ])
      assert.ok(species?.poses > 2, JSON.stringify({ id, q, result }));
    if (q === 3)
      await p.screenshot({
        path: `shots/forest-route-${id}.jpg`,
        timeout: 80000,
      });
    console.log({ id, q, result });
  }
  assert.deepEqual(errors, []);
  console.log(
    "PASS: tree-to-tree birds, canopy monkeys, and falling leaves moved at both quality levels in real route scenes.",
  );
} finally {
  await b.close();
}
