export const ids = [
  "XO8wew38VM8",
  "nkjEQ5QORuE",
  "z5y8Clp_TdE",
  "r8OQdKY7WUg",
  "0hJ4F-Nj5VY",
];
const $ = (key) => document.getElementById("vx-" + key);
const songs = [
  ...ids.map((_, i) => "Original track " + (i + 1)),
  "Luz Roja Super",
  "Aeroplane Lyrics",
  "Siente Dance Ultta",
  "MTG Diabolica Ultra",
  "Sem Demora",
  "Gane Baje Gadi",
  "Edward Maya & Vika",
  "RADWIMPS · すずめ",
  "Adele · Skyfall",
  "Billie Eilish",
  "Nej · Paro",
  "Daku Slowed",
];
const list = $("list");
songs.forEach((name, i) =>
  list.add(new Option(String(i + 1).padStart(2, "0") + "   " + name, i)),
);
list.onchange = () => select(Number(list.value) - index);
const panel = $("music"),
  video = $("video");
let index = 0,
  playing = false,
  serial = 0;
const status = (text) => ($("status").textContent = text);
export function radioPlaying() {
  return playing || !!frame.childElementCount;
}
export function syncSound(settings) {
  const mute = !settings.Sound || !settings.Master;
  if (video.muted !== mute) video.muted = mute;
}
function show(on) {
  playing = on;
  panel.classList.toggle("playing", on);
  const label = on ? "Pause" : "Play";
  $("play").title = label;
  $("play").setAttribute("aria-label", label);
  $("play").innerHTML =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
    (on ? "M6 4h4v16H6zM14 4h4v16h-4z" : "M7 4v16l13-8z") +
    '"/></svg>';
}
function paint() {
  $("track").textContent =
    String(index + 1).padStart(2, "0") + " / " + songs.length;
  list.value = index;
  $("direct").hidden = !ids[index];
  if (ids[index]) $("direct").href = "https://youtu.be/" + ids[index];

  video.src =
    (window.VXpack ? "./dist/music/" : "./music/") +
    "video" +
    (index + 1) +
    ".mp4";
  status("Track " + (index + 1) + " of " + songs.length);
}
async function start() {
  const token = ++serial;
  try {
    await video.play();
  } catch {
    if (token === serial) status("Playback unavailable. Select another track.");
  }
}
function select(delta) {
  index = (index + delta + songs.length) % songs.length;
  paint();
  start();
}
$("prev").onclick = () => select(-1);
$("next").onclick = () => select(1);
$("play").onclick = () => (video.paused ? start() : video.pause());
$("loop").onclick = () => {
  video.loop = !video.loop;
  $("loop").setAttribute("aria-pressed", String(video.loop));
  status(video.loop ? "Repeat one" : "Repeat off");
};
$("video-toggle").onclick = () => {
  panel.open = false;
  document.activeElement.blur();
};
video.onplaying = () => {
  show(true);
  status("Now playing");
};
video.onpause = () => {
  if (video.paused) {
    show(false);
    status("Paused");
  }
};
video.onended = () => {
  if (!video.loop) select(1);
};
video.onerror = () => {
  show(false);
  status("MP4 unavailable. Select another track.");
};
panel.addEventListener("keydown", (e) => {
  if (["Space", "Enter"].includes(e.code)) e.stopPropagation();
});
panel.addEventListener("click", (e) => {
  if (e.detail) e.target.closest("button,summary")?.blur();
});
panel.addEventListener("wheel", (e) => e.stopPropagation());
paint();
const frame = $("frame"),
  input = $("url");
function source(online) {
  $("stream").hidden = !online;
  $("library").hidden = online;
  $("track").hidden = online;
  $("yt").setAttribute("aria-pressed", String(online));
  $("lib").setAttribute("aria-pressed", String(!online));
  if (online) video.pause();
  else frame.replaceChildren();
}
$("yt").onclick = () => source(true);
$("lib").onclick = () => source(false);
panel.ontoggle = () => {
  if (!panel.open) frame.replaceChildren();
};
input.oninput = () => input.setCustomValidity("");
$("stream").onsubmit = (e) => {
  e.preventDefault();
  try {
    const url = new URL(input.value);
    const host = url.hostname.replace(/^(www|music|m)\./, "");
    const [kind, id] = url.pathname.slice(1).split("/");
    if (!["youtu.be", "youtube.com"].includes(host)) throw Error();
    const v =
      host === "youtu.be"
        ? kind
        : ["shorts", "live", "embed"].includes(kind)
          ? id
          : url.searchParams.get("v");
    const playlist = url.searchParams.get("list");
    if (!(v && /^[\w-]{11}$/.test(v)) && !playlist) throw Error();
    if (playlist && !/^[\w-]{2,128}$/.test(playlist)) throw Error();
    const target = new URL(
      "https://www.youtube.com/embed/" +
        (v && /^[\w-]{11}$/.test(v) ? v : "videoseries"),
    );
    if (playlist) target.searchParams.set("list", playlist);
    target.searchParams.set("playsinline", "1");
    const player = document.createElement("iframe");
    player.title = "YouTube player";
    player.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    player.src = target.href;
    frame.replaceChildren(player);
  } catch {
    input.setCustomValidity("Enter a YouTube video or playlist link.");
    input.reportValidity();
  }
};
source(true);
