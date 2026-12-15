import { readFileSync, writeFileSync, copyFileSync } from "node:fs";
const read = (path) => readFileSync("dist/" + path, "utf8");
const html = read("index.html");
const offline = html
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
const notices = [
  "three",
  "@fontsource/barlow-condensed",
  "@fontsource/orbitron",
  "@fontsource/inter",
]
  .map(
    (name) =>
      name + "\n" + readFileSync("node_modules/" + name + "/LICENSE", "utf8"),
  )
  .join("\n\n");
writeFileSync("dist/NOTICES.txt", notices);
writeFileSync(
  "Velocity-X.html",
  offline + "\n<!--\n" + notices.replaceAll("--", "—") + "\n-->",
);
