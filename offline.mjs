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
writeFileSync(
  "Velocity-X.html",
  offline + "\n<!--\n" + notices.replaceAll("--", "—") + "\n-->",
);
