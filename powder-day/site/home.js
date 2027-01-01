import { FILMS, LINKS, STORY, STORY_LEAD } from "../../shared/content.js";

const $ = selector => document.querySelector(selector);
const play = $(".play");
document.addEventListener("click", e => { if (!play.contains(e.target)) play.open = false; });
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && play.open) { play.open = false; $("summary").focus(); }
});

// The scene is a five second silent film. No animation loop, audio graph or GPU scene on the site.
const takes = { A:"shoulder", B:"hollow", C:"birches", film:"utsuroi" };
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const query = new URLSearchParams(location.search);
const requested = query.get("angle");
// Preserve a clean local playtest view without carrying site-only camera
// parameters, or any unrelated query parameters, into the game.
if (query.has("nobar")) {
  for (const link of play.querySelectorAll("a")) {
    const target = new URL(link.href);
    target.searchParams.set("nobar", "");
    link.href = target.href;
  }
}
let angle = Object.hasOwn(takes, requested) ? requested : "A";
const vista = $(".vista"), clip = $("video"), still = $(".snow");
const defaultAlt = still.alt;
let serial = 0, timeout;
function reveal() {
  vista.classList.remove("waiting");
  clearTimeout(timeout);
}
function settle() {
  reveal();
  vista.classList.remove("playing");
  clip.pause();
}
function scene(key, animate) {
  angle = key;
  const version = ++serial;
  const base = "site/" + takes[key];
  settle();
  const film = key === "film";
  vista.classList.toggle("film", film);
  still.alt = film ? "Mount Yotei rising over snow-covered Hokkaido" : defaultAlt;
  still.src = base + (animate ? ".jpg" : "-snow.jpg");
  for (const b of document.querySelectorAll("[data-take]")) b.setAttribute("aria-pressed", b.dataset.take === key);
  if (!animate) {
    clip.onplaying = clip.ontimeupdate = clip.onended = clip.onerror = null;
    if (clip.hasAttribute("src")) { clip.removeAttribute("src"); clip.load(); }
    return;
  }
  clip.muted = true;
  clip.src = base + ".mp4";
  clip.onplaying = () => {
    if (serial !== version || clip.paused) return;
    vista.classList.add("playing");
    still.src = base + "-snow.jpg";
  };
  // In the 4K Utsuroi cut, Blaize's powder spray fills the lens around 3.75s into the shot.
  clip.ontimeupdate = () => { if (clip.currentTime >= (film ? 3.75 : 1.12)) reveal(); };
  clip.onended = clip.onerror = settle;
  vista.classList.add("waiting");
  timeout = setTimeout(reveal, film ? 5400 : 2300);
  clip.play().catch(() => { if (serial === version) settle(); });
}
function toggleTitles() {
  const hide = vista.classList.toggle("clean");
  $(".hero-copy").inert = hide;
  $("#scene").setAttribute("aria-pressed", hide);
  $("#scene").setAttribute("aria-label", $("#scene").title = hide ? "Show titles" : "Hide titles");
}
for (const b of document.querySelectorAll("[data-take]")) {
  b.addEventListener("click", () => {
    const url = new URL(location.href);
    url.searchParams.set("angle", b.dataset.take);
    history.replaceState(null, "", url);
    scene(b.dataset.take, !motion.matches && !navigator.connection?.saveData);
  });
}
$("#replay").onclick = () => scene(angle, true);
$("#scene").onclick = toggleTitles;
$(".hero-copy").onfocusin = reveal;
motion.addEventListener("change", () => { if (motion.matches) scene(angle, false); });
scene(angle, !motion.matches && !navigator.connection?.saveData);

$("#story h2").textContent = STORY_LEAD;
$("#story div+div p").textContent = STORY[1];
for (const i of [0, 2, 6]) {
  const f = FILMS[i], card = document.createElement("a");
  card.className = "card";
  card.href = f.url;
  card.dataset.film = i;
  card.innerHTML = '<span class="frame"><img loading="lazy" alt="" referrerpolicy="no-referrer"><span></span></span><strong></strong><small></small>';
  const img = card.querySelector("img");
  img.onerror = () => { img.onerror = null; img.src = "site/" + ["shoulder","hollow","birches"][[0,2,6].indexOf(i)] + "-snow.jpg"; };
  img.src = f.thumbFallback;
  card.querySelector(".frame span").textContent = f.length;
  card.querySelector("strong").textContent = f.title.split(" | ")[0].replace(" (Full Ski Film)", "");
  card.querySelector("small").textContent = f.where;
  $("#reels").append(card);
}
for (const {label, url} of Object.values(LINKS)) {
  const a = document.createElement("a");
  a.href = url; a.textContent = label;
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
