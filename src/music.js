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
  playIcon($("play"), on);
}
function playIcon(button, on) {
  const label = on ? "Pause" : "Play";
  button.title = label;
  button.setAttribute("aria-label", label);
  button.innerHTML =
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
const bar = document.createElement("div"),
  hint = document.createElement("small");
bar.className = "vx-controls";
bar.hidden = true;
hint.setAttribute("role", "status");
frame.after(bar, hint);
const [prev, toggle, next, repeat, hide] = [
  "prev",
  "play",
  "next",
  "loop",
  "video-toggle",
].map((key) => {
  const button = $(key).cloneNode(true);
  button.id = "vx-online-" + key;
  bar.append(button);
  return button;
});
const summary = panel.querySelector("summary");
function mini(on) {
  panel.classList.toggle("mini", on);
  panel.scrollTop = 0;
  summary.title = on ? "Restore VX Radio" : "Music player";
  summary.setAttribute("aria-label", summary.title);
}
summary.addEventListener("click", (event) => {
  if (panel.classList.contains("mini")) {
    event.preventDefault();
    mini(false);
  }
});
hide.onclick = () => {
  mini(true);
  summary.focus({ preventScroll: true });
};
hide.title = "Minimize YouTube";
hide.setAttribute("aria-label", hide.title);
let yt,
  api,
  timeout,
  loop = false;
function unload() {
  mini(false);
  clearTimeout(timeout);
  const old = yt;
  yt = null;
  old?.destroy();
  frame.replaceChildren();
  bar.hidden = true;
  hint.textContent = "";
  panel.classList.toggle("playing", playing);
}
function loadAPI() {
  if (window.YT?.Player) return Promise.resolve();
  if (!api)
    api = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      window.onYouTubeIframeAPIReady = resolve;
      script.onerror = () => {
        api = null;
        script.remove();
        reject();
      };
      script.src = "https://www.youtube.com/iframe_api";
      document.head.append(script);
    });
  return api;
}
async function connect(iframe, playlist) {
  bar.hidden = false;
  for (const b of bar.children) b.disabled = b !== hide;
  loop = false;
  repeat.setAttribute("aria-pressed", "false");
  repeat.title = playlist ? "Loop playlist" : "Loop video";
  repeat.setAttribute("aria-label", repeat.title);
  playIcon(toggle, false);
  hint.textContent = "Connecting controls…";
  const active = () => frame.contains(iframe);
  const fallback = () => {
    if (active()) hint.textContent = "Use the controls in the video.";
  };
  timeout = setTimeout(fallback, 12000);
  try {
    await loadAPI();
    if (!active()) return;
    yt = new window.YT.Player(iframe, {
      events: {
        onReady: ({ target }) => {
          if (!active()) return;
          clearTimeout(timeout);
          toggle.disabled = repeat.disabled = false;
          prev.disabled = next.disabled = !playlist;
          hint.textContent = playlist
            ? ""
            : "Load a playlist to use previous and next.";
          playIcon(toggle, target.getPlayerState() === 1);
        },
        onStateChange: ({ data, target }) => {
          if (!active()) return;
          const on = data === 1 || data === 3;
          playIcon(toggle, on);
          panel.classList.toggle("playing", on);
          if (data === 0 && loop && !playlist) {
            target.seekTo(0, true);
            target.playVideo();
          }
        },
        onError: () => {
          if (active()) {
            clearTimeout(timeout);
            hint.textContent = "YouTube could not play this link.";
          }
        },
      },
    });
  } catch {
    fallback();
  }
  prev.onclick = () => yt.previousVideo();
  next.onclick = () => yt.nextVideo();
  toggle.onclick = () =>
    [1, 3].includes(yt.getPlayerState()) ? yt.pauseVideo() : yt.playVideo();
  repeat.onclick = () => {
    loop = !loop;
    repeat.setAttribute("aria-pressed", String(loop));
    if (playlist) yt.setLoop(loop);
  };
}

function source(online) {
  $("stream").hidden = !online;
  $("library").hidden = online;
  $("track").hidden = online;
  $("yt").setAttribute("aria-pressed", String(online));
  $("lib").setAttribute("aria-pressed", String(!online));
  if (online) video.pause();
  else unload();
}
$("yt").onclick = () => source(true);
$("lib").onclick = () => source(false);
panel.ontoggle = () => {
  if (!panel.open) unload();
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
    target.searchParams.set("enablejsapi", "1");
    if (location.protocol !== "file:")
      target.searchParams.set("origin", location.origin);
    unload();
    player.src = target.href;
    frame.replaceChildren(player);
    connect(player, !!playlist);
  } catch {
    input.setCustomValidity("Enter a YouTube video or playlist link.");
    input.reportValidity();
  }
};
source(true);
