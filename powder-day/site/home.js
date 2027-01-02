import * as content from "../../shared/content.js";
import { createSave } from "../../shared/save.js";
import { initIntro } from "./intro.js";
import { mountHubDeck } from "./hub-deck.js";

const { FILMS, LINKS } = content;
const $ = selector => document.querySelector(selector);
const play = $(".play"), status = $("#status"), stage = $("#stage");
const save = createSave();

// Carry a clean local playtest view into Powder Day without site-only parameters.
if (new URLSearchParams(location.search).has("nobar")) {
  const target = new URL(play.href);
  target.searchParams.set("nobar", "");
  play.href = target.href;
}

// Compact brand-coloured social icons on the hub (all 44px+ hit targets, a11y external hints).
const GLYPHS = {
  instagram: '<rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r="1.2" fill="currentColor" stroke="none"/>',
  facebook: '<path fill="currentColor" stroke="none" d="M14 21v-8h2.9l.5-3.4H14V7.4c0-1 .4-1.7 1.8-1.7h1.8V2.6c-.4-.1-1.3-.2-2.4-.2-2.8 0-4.7 1.7-4.7 4.7v2.5H7.6V13h2.9v8Z"/>',
  threads: '<path d="M17.5 8.2C16.7 5.3 14.8 3.7 12 3.7c-4 0-6.3 3-6.3 8.3s2.3 8.3 6.4 8.3c3.4 0 5.7-1.8 5.7-4.4 0-3-2.6-4.3-5.7-4.3-2.3 0-3.7 1-3.7 2.6 0 1.5 1.2 2.4 2.9 2.4 2.3 0 3.5-1.5 3.5-4.2 0-2.5-1.1-3.8-3-3.8-1.2 0-2.1.5-2.7 1.4"/>',
  youtube: '<rect x="2.5" y="5.5" width="19" height="13" rx="4" fill="currentColor" stroke="none"/><path d="M10.2 9.2v5.6l5-2.8Z" fill="#fff" stroke="none"/>'
};

for (const key of ["instagram", "facebook", "threads", "youtube"]) {
  const item = LINKS[key];
  const label = (key === "instagram" || key === "youtube" ? item.label + " " + item.handle : item.label);
  const link = Object.assign(document.createElement("a"), {
    href: item.url,
    target: "_blank",
    rel: "noopener noreferrer",
    className: "social social--" + key,
    title: label
  });
  link.setAttribute("aria-label", label + ", opens in a new tab");
  link.innerHTML = `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GLYPHS[key]}</svg>`;
  $("#hero-socials").append(link);
}

mountHubDeck($("#hub-deck"));
const intro = initIntro(stage);

// Scoped click listener inside #stage so open modal panels outside #stage stay clean.
stage.addEventListener("click", async e => {
  const trigger = e.target.closest("button[data-panel],button[data-film]");
  if (!trigger || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
  e.preventDefault();
  intro.pause();
  try {
    const { bindSave, open } = await import("./panels.js");
    bindSave(save);
    await open(trigger.dataset.panel || "creators", {
      filmId: FILMS[trigger.dataset.film]?.id,
      opener: trigger
    });
  } catch (error) {
    console.error(error);
    status.textContent = "Couldn't load this section. Please try again.";
  }
});
