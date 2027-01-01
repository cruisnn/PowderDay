// Only the DOM views are shared with Powder Day. Nothing here imports the game.
import * as content from "../../shared/content.js";
import * as safety from "../../shared/safety.js";
import { createSave } from "../../shared/save.js";
import { h } from "../ui/parts/dom.js";
import { openSheet } from "../ui/parts/sheet.js";
import { closeButton, firstHeading } from "../ui/parts/sheet.js";
import { storyPanel } from "../ui/views/story.js";
import { filmsPanel } from "../ui/views/films.js";
import { boardPanel } from "../ui/views/board.js";
import { trainingPanel } from "../ui/views/training.js";
import { sillPanel } from "../ui/views/sill.js";

function merchPanel(ctx) {
  const merch = ctx.content.MERCH, view = { label: "Merch" };
  view.el = h("div.merch", null,
    h("header.panel-top", null,
      firstHeading("h2", "lop-title", "Merch"),
      closeButton(() => view.close())),
    h("p.merch-lead", null, merch.lead),
    h("ul.merch-list", { role: "list" }, merch.tees.map(([name, note]) =>
      h("li", null, h("strong", null, name), h("span", null, note)))),
    h("p.merch-note", null, merch.note));
  return view;
}

const styles = Promise.all(["tokens", "ui", "panels", "lodge"].map(name => new Promise((resolve, reject) => {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "ui/" + name + ".css";
  link.onload = resolve;
  link.onerror = reject;
  document.head.append(link);
}))).then(() => Promise.all(["site/trophies.css", "site/home.css"].map(href => new Promise((resolve) => {
  const skin = document.createElement("link");
  skin.rel = "stylesheet";
  skin.href = href;
  skin.onload = resolve;
  skin.onerror = resolve;
  document.head.append(skin);
}))));
const views = { lodge:filmsPanel, story:storyPanel, shelf:sillPanel, board:boardPanel, training:trainingPanel, merch:merchPanel };
const stack = new Map();
const playHref = () => {
  const url = new URL("play.html", location.href);
  if (new URLSearchParams(location.search).has("nobar")) url.searchParams.set("nobar", "");
  return url.href;
};
const ctx = {
  root: document.querySelector("#panels"), content, safety, save:createSave(), flags:{}, open, site:true,
  asset: path => new URL("../../assets/" + path, import.meta.url).href,
  glasses: path => new URL("../assets/glasses/" + path, import.meta.url).href,
  say: message => { document.querySelector("#status").textContent = message; },
  calm: () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  launch: () => location.assign(playHref())
};
export function bindSave(sharedSave) {
  if (sharedSave) ctx.save = sharedSave;
}
export async function open(name, props = {}) {
  await styles;
  if (stack.has(name)) return;
  const view = views[name](ctx, props);
  const sheet = openSheet(ctx.root, {
    name, label:view.label, view, calm:ctx.calm,
    onClosed: () => stack.delete(name)
  });
  view.close = (now, reason) => sheet.close(now, reason);
  stack.set(name, sheet);
}
