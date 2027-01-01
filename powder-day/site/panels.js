// Only the DOM views are shared with Powder Day. Nothing here imports the game.
import * as content from "../../shared/content.js";
import * as safety from "../../shared/safety.js";
import { createSave } from "../../shared/save.js";
import { h } from "../ui/parts/dom.js";
import { openSheet, closeButton, firstHeading } from "../ui/parts/sheet.js";
import { storyPanel } from "../ui/views/story.js";
import { filmsPanel } from "../ui/views/films.js";
import { boardPanel } from "../ui/views/board.js";
import { trainingPanel } from "../ui/views/training.js";
import { sillPanel } from "../ui/views/sill.js";
import { mountCommunityForum } from "./community.js";

// Nothing is for sale, so this stays one plain card.
function merchPanel(ctx) {
  const merch = ctx.content.MERCH, view = { label: "Merch" };
  view.el = h("div.merch", null,
    h("header.panel-top", null,
      firstHeading("h2", "lop-title", "Merch"),
      closeButton(() => view.close())),
    h("section.merch-card", null,
      h("img", { src: ctx.asset("brand/wordmark.svg"), alt: "Love of Powder", width: 1988, height: 361 }),
      h("h3", null, merch.title),
      h("p", null, merch.lead)),
    h("p.merch-note", null, merch.teesLabel + " ", merch.tees.map(([name], i) => [i ? ", " : "", h("b", null, name)]), "."));
  return view;
}

function communityPanel(ctx) {
  const view = { label: "Community Town Square" };
  const host = h("div.community-panel-host");
  const forum = mountCommunityForum(host, {
    content: ctx.content,
    save: ctx.save,
    onOpenPanel: name => {
      view.close?.(true, "switch");
      ctx.open(name);
    }
  });
  view.el = h("div.community-sheet", null,
    h("header.panel-top.community-sheet-top", null,
      h("img", { src: ctx.asset("brand/icon-512.png"), alt: "", width: 52, height: 52 }),
      firstHeading("h2", "lop-title", "Town Square"),
      closeButton(() => view.close())),
    host);
  view.destroy = () => forum?.destroy?.();
  return view;
}

const styles = Promise.all(["tokens", "ui", "panels", "lodge"].map(name => new Promise((resolve, reject) => {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "ui/" + name + ".css";
  link.onload = resolve;
  link.onerror = reject;
  document.head.append(link);
}))).then(() => Promise.all(["site/trophies.css", "site/community.css", "site/home.css"].map(href => new Promise((resolve) => {
  const skin = document.createElement("link");
  skin.rel = "stylesheet";
  skin.href = href;
  skin.onload = resolve;
  skin.onerror = resolve;
  document.head.append(skin);
}))));

const views = {
  lodge: filmsPanel,
  story: storyPanel,
  shelf: sillPanel,
  board: boardPanel,
  training: trainingPanel,
  merch: merchPanel,
  community: communityPanel
};
const stack = new Map();
const ctx = {
  root: document.querySelector("#panels"), content, safety, save: createSave(), flags: {}, open, site: true,
  asset: path => new URL("../../assets/" + path, import.meta.url).href,
  glasses: path => new URL("../assets/glasses/" + path, import.meta.url).href,
  say: message => { document.querySelector("#status").textContent = message; },
  calm: () => matchMedia("(prefers-reduced-motion: reduce)").matches
};
export function bindSave(sharedSave) {
  if (sharedSave) ctx.save = sharedSave;
}
export async function open(name, props = {}) {
  await styles;
  if (stack.has(name)) return;
  const view = views[name](ctx, props);
  const sheet = openSheet(ctx.root, {
    name, label: view.label, view, calm: ctx.calm,
    onClosed: () => stack.delete(name)
  });
  view.close = (now, reason) => sheet.close(now, reason);
  stack.set(name, sheet);
}
