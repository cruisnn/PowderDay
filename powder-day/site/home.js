import * as content from "../../shared/content.js";
import { createSave } from "../../shared/save.js";
import { initHero } from "./hero-brand.js";
import { mountSocialShowcase } from "./social-showcase.js";
import { mountCommunityForum } from "./community.js";

const { FILMS, LINKS, STORY, STORY_LEAD } = content;
const $ = selector => document.querySelector(selector);
const play = $(".play");
const query = new URLSearchParams(location.search);
const stillSrc = "site/utsuroi-snow.jpg";
const save = createSave();

// Carry a clean local playtest view into Powder Day without site-only camera parameters.
if (query.has("nobar") && play) {
  const target = new URL(play.href);
  target.searchParams.set("nobar", "");
  play.href = target.href;
}

async function openPanel(name, props = {}) {
  try {
    const { bindSave, open } = await import("./panels.js");
    bindSave(save);
    await open(name, props);
  } catch (error) {
    console.error(error);
    $("#status").textContent = "Couldn't load this section. Please try again.";
  }
}

function openFilmByIndex(filmIndex) {
  const film = FILMS[Number(filmIndex)] || FILMS[0];
  return openPanel("lodge", { filmId: film?.id });
}

function scrollToSection(target) {
  const node = typeof target === "string" ? document.querySelector(target) : target;
  if (!node) return;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  node.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
}

// 1. Hero opening pass -> white-powder Love of Powder logo reveal -> crisp 4K Mount Yotei still.
initHero($(".vista"));

// 2. 3D Kinetic Community & Social Showcase + Creator Spotlights.
mountSocialShowcase($("#showcase"), {
  content,
  onOpenFilm: openFilmByIndex,
  onOpenPanel: name => openPanel(name),
  onScrollTo: scrollToSection
});

// 3. Featured Films strip (original Hokkaido filmmaking by Blaize Kelly).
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
  card.querySelector("small").textContent = f.where + " · " + f.credit;
  $("#reels").append(card);
}

// 4. Website Community Town Square / Lodge Board.
mountCommunityForum($("#community"), {
  content,
  save,
  onOpenPanel: name => openPanel(name)
});

// 5. Our Story preview (Marlene's approved sentences verbatim).
$("#story h2").textContent = STORY_LEAD;
$("#story div+div p").textContent = STORY[1];

// 6. Footer official channels.
for (const key of ["instagram", "facebook", "threads", "youtube"]) {
  const item = LINKS[key];
  if (!item) continue;
  const a = document.createElement("a");
  a.href = item.url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  a.textContent = item.label;
  $(".end nav").append(a);
}

// 7. Panel and film link delegation.
document.addEventListener("click", async e => {
  const trigger = e.target.closest("[data-panel],[data-film]");
  if (!trigger || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
  e.preventDefault();
  try {
    const { bindSave, open } = await import("./panels.js");
    bindSave(save);
    await open(trigger.dataset.panel || "lodge", { filmId: FILMS[trigger.dataset.film]?.id });
  } catch (error) {
    console.error(error);
    if (trigger.href) location.assign(trigger.href);
    else $("#status").textContent = "Couldn't load this section. Please try again.";
  }
});
