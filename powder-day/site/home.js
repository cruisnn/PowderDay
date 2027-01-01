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

// The official channels: on the hub.
const GLYPHS = {
  instagram: '<rect x="3.500" y="3.500" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7h.01" stroke-width="2.800"/>',
  facebook: '<path stroke="none" fill="currentColor" d="M14 24V14h3.4l.6-4H14V7.5Q14 5 16.7 5H18V1.5Q17 1 15.4 1 9.7 1 9.7 7.1V10H6v4h3.7v10Z"/>',
  threads: '<path d="M17.500 8.200C16.700 5.300 14.800 3.700 12 3.700c-4 0-6.300 3-6.300 8.300s2.300 8.300 6.400 8.300c3.400 0 5.700-1.800 5.700-4.400 0-3-2.600-4.300-5.700-4.300-2.300 0-3.700 1-3.700 2.600 0 1.500 1.200 2.400 2.900 2.400 2.300 0 3.500-1.500 3.500-4.200 0-2.500-1.100-3.800-3-3.800-1.200 0-2.100.500-2.700 1.400"/>',
  youtube: '<path d="M9 6v12l10-6Z" fill="currentColor" stroke="none"/>'
};
for (const key of ["instagram", "facebook", "threads", "youtube"]) {
  const item = LINKS[key];
  const title = key === "instagram" || key === "youtube" ? item.label + " " + item.handle : item.label;
  const pill = Object.assign(document.createElement("a"), {
    href: item.url, target: "_blank", rel: "noopener noreferrer", title, className: "social " + key
  });
  pill.setAttribute("aria-label", title);
  pill.insertAdjacentHTML("afterbegin", `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${GLYPHS[key]}</svg>`);
  $("#hero-socials").append(pill);
}

mountHubDeck($("#hub-deck"));
const intro = initIntro(stage);

// Everything that opens a section, wherever it sits on the page.
stage.addEventListener("click", async e => {
  const trigger = e.target.closest("button[data-panel],button[data-film]");
  if (!trigger || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button) return;
  e.preventDefault();
  intro.pause();
  try {
    const { bindSave, open } = await import("./panels.js");
    bindSave(save);
    await open(trigger.dataset.panel || "lodge", { filmId: FILMS[trigger.dataset.film]?.id });
  } catch (error) {
    console.error(error);
    status.textContent = "Couldn't load this section. Please try again.";
  }
});
