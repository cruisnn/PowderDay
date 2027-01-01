import { FILMS, LINKS, STORY, STORY_LEAD } from "../../shared/content.js";

const $ = selector => document.querySelector(selector);
const play = $(".play");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const query = new URLSearchParams(location.search);

// Carry a clean local playtest view into Powder Day without site-only camera parameters.
if (query.has("nobar") && play) {
  const target = new URL(play.href);
  target.searchParams.set("nobar", "");
  play.href = target.href;
}

const vista = $(".vista"), openClip = $(".film-open"), loopClip = $(".film-loop"), still = $(".snow");
const stillSrc = "site/utsuroi-snow.jpg";
let serial = 0, timeout, loopReady = false, handed = false;

function reveal() {
  vista.classList.remove("waiting");
  clearTimeout(timeout);
}
function pauseClips() {
  openClip.pause();
  loopClip.pause();
}
function showStill() {
  reveal();
  vista.classList.remove("playing", "looping");
  pauseClips();
  still.src = stillSrc;
}
function canMove() {
  return !motion.matches && !navigator.connection?.saveData;
}
function armLoop() {
  loopReady = false;
  loopClip.muted = true;
  loopClip.defaultMuted = true;
  loopClip.loop = true;
  loopClip.playsInline = true;
  loopClip.preload = "auto";
  loopClip.oncanplay = () => { loopReady = true; };
  loopClip.onerror = () => { loopReady = false; };
  if (!loopClip.getAttribute("src")) {
    loopClip.src = "site/utsuroi-loop.mp4";
    loopClip.load();
  } else if (loopClip.readyState >= 2) {
    loopReady = true;
  }
}
function handoff(version) {
  if (serial !== version || handed) return;
  handed = true;
  if (!loopReady) {
    showStill();
    return;
  }
  try { loopClip.currentTime = 0; } catch (e) { /* some browsers reject a seek before metadata */ }
  loopClip.play().then(() => {
    if (serial !== version) return;
    vista.classList.add("looping");
    vista.classList.remove("playing");
    reveal();
    setTimeout(() => { if (serial === version) openClip.pause(); }, 480);
  }).catch(() => { if (serial === version) showStill(); });
}
function playFilm() {
  const version = ++serial;
  handed = false;
  vista.classList.add("film");
  still.src = stillSrc;
  still.alt = "Mount Yotei rising over snow-covered Hokkaido";
  vista.classList.remove("playing", "looping");
  pauseClips();
  if (!canMove()) {
    if (openClip.hasAttribute("src")) { openClip.removeAttribute("src"); openClip.load(); }
    if (loopClip.hasAttribute("src")) { loopClip.removeAttribute("src"); loopClip.load(); }
    reveal();
    return;
  }
  armLoop();
  openClip.muted = true;
  openClip.defaultMuted = true;
  openClip.playsInline = true;
  openClip.preload = "auto";
  openClip.src = "site/utsuroi.mp4";
  openClip.onplaying = () => {
    if (serial !== version || openClip.paused) return;
    vista.classList.add("playing");
  };
  // In the 4K Utsuroi cut, Blaize's powder spray fills the lens around 3.75s into the shot.
  openClip.ontimeupdate = () => {
    if (serial !== version) return;
    if (openClip.currentTime >= 3.75) reveal();
    if (openClip.duration && openClip.duration - openClip.currentTime <= 0.28) handoff(version);
  };
  openClip.onended = () => handoff(version);
  openClip.onerror = () => { if (serial === version) showStill(); };
  vista.classList.add("waiting");
  timeout = setTimeout(reveal, 5400);
  openClip.play().catch(() => { if (serial === version) showStill(); });
}
function toggleTitles() {
  const hide = vista.classList.toggle("clean");
  $(".hero-copy").inert = hide;
  $("#scene").setAttribute("aria-pressed", hide);
  $("#scene").setAttribute("aria-label", $("#scene").title = hide ? "Show titles" : "Hide titles");
}
$("#replay").onclick = () => playFilm();
$("#scene").onclick = toggleTitles;
$(".hero-copy").onfocusin = reveal;
motion.addEventListener("change", () => { if (motion.matches) playFilm(); });
playFilm();

$("#story h2").textContent = STORY_LEAD;
$("#story div+div p").textContent = STORY[1];
for (const i of [0, 2, 6]) {
  const f = FILMS[i], card = document.createElement("a");
  card.className = "card";
  card.href = f.url;
  card.dataset.film = i;
  card.innerHTML = '<span class="frame"><img loading="lazy" alt="" referrerpolicy="no-referrer"><span></span></span><strong></strong><small></small>';
  const img = card.querySelector("img");
  img.onerror = () => { img.onerror = null; img.src = stillSrc; };
  img.src = f.thumbFallback;
  card.querySelector(".frame span").textContent = f.length;
  card.querySelector("strong").textContent = f.title.split(" | ")[0].replace(" (Full Ski Film)", "");
  card.querySelector("small").textContent = f.where + " · Filmed by Blaize Kelly";
  $("#reels").append(card);
}
for (const key of ["instagram", "facebook", "threads"]) {
  const item = LINKS[key];
  if (!item) continue;
  const a = document.createElement("a");
  a.href = item.url; a.textContent = item.label;
  $(".end nav").append(a);
}
document.addEventListener("click", async e => {
  const trigger = e.target.closest("[data-panel],[data-film]");
  if (!trigger || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
  e.preventDefault();
  try {
    const { open } = await import("./panels.js");
    await open(trigger.dataset.panel || "lodge", { filmId: FILMS[trigger.dataset.film]?.id });
  } catch (error) {
    console.error(error);
    if (trigger.href) location.assign(trigger.href);
    else $("#status").textContent = "Couldn’t load this section. Please try again.";
  }
});
