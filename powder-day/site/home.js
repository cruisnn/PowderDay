import * as content from "../../shared/content.js";
import { createSave } from "../../shared/save.js";
import { initHero } from "./hero-brand.js";
import { mountHubDeck } from "./hub-deck.js";

const { FILMS, LINKS, SOCIAL_PROOF } = content;
const $ = selector => document.querySelector(selector);
const play = $(".play");
const query = new URLSearchParams(location.search);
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

// 1. Opening powder wipe -> 3D viral social hype sequence -> crisp 4K Mount Yotei hub.
initHero($(".vista"), { socialProof: SOCIAL_PROOF });

// 2. Direct official social pills right inside the hero landing screen (not hidden at bottom).
const heroSocials = $("#hero-socials");
if (heroSocials) {
  for (const key of ["instagram", "facebook", "threads", "youtube"]) {
    const item = LINKS[key];
    if (!item) continue;
    const a = document.createElement("a");
    a.className = "hero-social-pill";
    a.href = item.url;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.textContent = key === "instagram" || key === "youtube" ? item.label + " " + item.handle : item.label;
    heroSocials.append(a);
  }
}

// 3. Interactive 3D Portal Deck inside the one-screen Mount Yotei hub.
mountHubDeck($("#hub-deck"), {
  onOpenPanel: name => openPanel(name),
  onPlay: () => location.assign(play ? play.href : "play.html")
});

// 4. Slim footer channel links.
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

// 5. Panel and film click delegation.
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
