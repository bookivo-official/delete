import { gzipSync } from "node:zlib";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const read = (path) => readFileSync("dist/" + path, "utf8");
const html = read("index.html");
const pack = {};
for (const name of readdirSync("dist/art")) {
  const type =
    {
      webp: "image/webp",
      glb: "model/gltf-binary",
      mp3: "audio/mpeg",
      ogg: "audio/ogg",
      wav: "audio/wav",
    }[name.split(".").pop()] || "application/octet-stream";
  pack[name] =
    "data:" +
    type +
    ";base64," +
    readFileSync("dist/art/" + name).toString("base64");
}
const offline = html
  .replaceAll('new URL("./music/video', 'new URL("./dist/music/video')
  .replace(
    "<head>",
    () => "<head><script>window.VXpack=" + JSON.stringify(pack) + "</script>",
  )
  .replace(
    /<script type="module" crossorigin src="([^"]+)"><\/script>/,
    (_, path) =>
      '<script type="module">' +
      read(path).replaceAll("</script", "<\\/script") +
      "</script>",
  )
  .replace(
    /<link rel="stylesheet" crossorigin href="([^"]+)">/,
    (_, path) =>
      "<style>" +
      read(path).replace(
        /url\((["']?)([^()"']+?\.(woff2?))\1\)/g,
        (_, quote, url, fmt) => {
          let data = readFileSync(
            new URL(url, new URL("dist/" + path, import.meta.url)),
          );
          return (
            "url(data:font/" + fmt + ";base64," + data.toString("base64") + ")"
          );
        },
      ) +
      "</style>",
  );
const notices =
  [
    "three",
    "@fontsource/barlow-condensed",
    "@fontsource/orbitron",
    "@fontsource/inter",
  ]
    .map(
      (name) =>
        name + "\n" + readFileSync("node_modules/" + name + "/LICENSE", "utf8"),
    )
    .join("\n\n") +
  "\n" +
  read("ASSETS.md");
writeFileSync("dist/NOTICES.txt", notices);
const standalone =
  offline + "\n<!--\n" + notices.replaceAll("--", "—") + "\n-->";
const compressed =
  standalone.length > 18_000_000
    ? gzipSync(standalone, { level: 9 }).toString("base64")
    : null;
// A recent browser can open this file directly, with no server or network.
// Keep the generated game and every asset intact inside the local pack.
writeFileSync(
  "Velocity-X.html",
  compressed
    ? '<!doctype html><html lang="en"><meta charset="utf-8"><title>Velocity X 2.0</title><link rel="icon" href="data:,"><body style="background:#10151c;color:white;font:18px system-ui;padding:32px">Opening the offline game…<script>const packed=' +
        JSON.stringify(compressed) +
        ';(async()=>{const toBytes=Uint8Array.fromBase64 || (s=>{const raw=atob(s);const b=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)b[i]=raw.charCodeAt(i);return b});const html=await new Response(new Blob([toBytes.call(Uint8Array,packed)]).stream().pipeThrough(new DecompressionStream("gzip"))).text();document.open();document.write(html);document.close()})().catch(e=>{document.body.textContent="Could not open the standalone edition. Try an up-to-date browser or run the supplied dist folder from a local server.";console.error(e)});</script></body></html>'
    : standalone,
);
