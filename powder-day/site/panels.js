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
import { mountSocialShowcase } from "./social-showcase.js";

function merchPanel(ctx) {
  const merch = ctx.content.MERCH, view = { label: "Merch" };
  const iconSrc = ctx.asset("brand/wordmark.svg");
  view.el = h("div.merch", null,
    h("header.panel-top", null,
      firstHeading("h2", "lop-title", "Community Merch"),
      closeButton(() => view.close())),
    h("p.merch-lead", null, merch.lead),
    h("section.merch-ethos", null,
      h("div.merch-preview", null,
        h("div.merch-tee-card", null,
          h("span.merch-tee-tag", null, "Flagship Community Tee · Preview"),
          h("img", { src: iconSrc, alt: "Love of Powder original black mark on white tee preview", width: 1988, height: 361 }),
          h("p.merch-tee-sub", null, "Original black peaks mark on clean snow white. Built to rep on the hill."))),
      h("div.merch-ethos-copy", null,
        h("h3", null, "Built for the Crew, Never a Cash Grab"),
        h("p", null, merch.ethos || merch.lead),
        h("div.merch-ethos-actions", null,
          h("button.lop-btn", { type: "button", onclick: () => { view.close?.(true, "switch"); ctx.open("community"); } }, "Join Town Square"),
          h("button.lop-btn.lop-btn--quiet", { type: "button", onclick: () => { view.close?.(true, "switch"); ctx.open("shelf"); } }, "Open Trophies")))),
    h("ul.merch-list", { role: "list" }, merch.tees.map(([name, note]) =>
      h("li", null, h("strong", null, name), h("span", null, note)))),
    h("p.merch-note", null, merch.note));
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
      firstHeading("h2", "lop-title", "Community Town Square"),
      closeButton(() => view.close())),
    host);
  view.destroy = () => forum?.destroy?.();
  return view;
}

function rootsPanel(ctx) {
  const view = { label: "Viral Roots & Community" };
  const host = h("div.roots-panel-host");
  const showcase = mountSocialShowcase(host, {
    content: ctx.content,
    onOpenFilm: idx => {
      const film = ctx.content.FILMS[Number(idx)] || ctx.content.FILMS[0];
      view.close?.(true, "switch");
      ctx.open("lodge", { filmId: film?.id });
    },
    onOpenPanel: name => {
      view.close?.(true, "switch");
      ctx.open(name);
    },
    onScrollTo: target => {
      if (target === "#community") {
        view.close?.(true, "switch");
        ctx.open("community");
      }
    }
  });
  view.el = h("div.roots-sheet", null,
    h("header.panel-top.roots-sheet-top", null,
      firstHeading("h2", "lop-title", "Viral Roots & Community"),
      closeButton(() => view.close())),
    host);
  view.destroy = () => showcase?.destroy?.();
  return view;
}

const styles = Promise.all(["tokens", "ui", "panels", "lodge"].map(name => new Promise((resolve, reject) => {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "ui/" + name + ".css";
  link.onload = resolve;
  link.onerror = reject;
  document.head.append(link);
}))).then(() => Promise.all(["site/trophies.css", "site/community.css", "site/social-showcase.css", "site/home.css"].map(href => new Promise((resolve) => {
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
  community: communityPanel,
  roots: rootsPanel
};
const stack = new Map();
const playHref = () => {
  const url = new URL("play.html", location.href);
  if (new URLSearchParams(location.search).has("nobar")) url.searchParams.set("nobar", "");
  return url.href;
};
const ctx = {
  root: document.querySelector("#panels"), content, safety, save: createSave(), flags: {}, open, site: true,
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
    name, label: view.label, view, calm: ctx.calm,
    onClosed: () => stack.delete(name)
  });
  view.close = (now, reason) => sheet.close(now, reason);
  stack.set(name, sheet);
}
