export const ids = [
  "XO8wew38VM8",
  "nkjEQ5QORuE",
  "z5y8Clp_TdE",
  "r8OQdKY7WUg",
  "0hJ4F-Nj5VY",
];
const $ = (key) => document.getElementById("vx-" + key);
const panel = $("music"),
  video = $("video");
let index = 0,
  playing = false,
  serial = 0;
const status = (text) => ($("status").textContent = text);
export function radioPlaying() {
  return playing;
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
  $("track").textContent = String(index + 1).padStart(2, "0") + " / 05";
  $("direct").href = "https://youtu.be/" + ids[index];

  video.src =
    (window.VXpack ? "./dist/music/" : "./music/") +
    "video" +
    (index + 1) +
    ".mp4";
  status("Track " + (index + 1) + " of 5");
}
async function start() {
  const token = ++serial;
  try {
    await video.play();
  } catch {
    if (token === serial) status("Playback unavailable. Try the YouTube link.");
  }
}
function select(delta) {
  index = (index + delta + ids.length) % ids.length;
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
  status("MP4 unavailable. Try the YouTube link.");
};
panel.addEventListener("keydown", (e) => {
  if (["Space", "Enter"].includes(e.code)) e.stopPropagation();
});
panel.addEventListener("click", (e) => {
  if (e.detail) e.target.closest("button,summary")?.blur();
});
panel.addEventListener("wheel", (e) => e.stopPropagation());
paint();
