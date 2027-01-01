// Only the DOM views are shared with Powder Day. Nothing here imports the game.
import * as content from "../../shared/content.js";
import * as safety from "../../shared/safety.js";
import { createSave } from "../../shared/save.js";
import { openSheet } from "../ui/parts/sheet.js";
import { storyPanel } from "../ui/views/story.js";
import { filmsPanel } from "../ui/views/films.js";
import { boardPanel } from "../ui/views/board.js";
import { trainingPanel } from "../ui/views/training.js";
import { sillPanel } from "../ui/views/sill.js";

const styles = Promise.all(["tokens", "ui", "panels", "lodge"].map(name => new Promise((resolve, reject) => {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "ui/" + name + ".css";
  link.onload = resolve;
  link.onerror = reject;
  document.head.append(link);
})));
const views = { lodge:filmsPanel, story:storyPanel, shelf:sillPanel, board:boardPanel, training:trainingPanel };
const stack = new Map();
const ctx = {
  root: document.querySelector("#panels"), content, safety, save:createSave(), flags:{}, open,
  asset: path => new URL("../../assets/" + path, import.meta.url).href,
  glasses: path => new URL("../assets/glasses/" + path, import.meta.url).href,
  say: message => { document.querySelector("#status").textContent = message; },
  calm: () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  launch: () => location.assign("play.html?phase=lift")
};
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
