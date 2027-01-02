// Website section loader. Shares only read-only UI views with Powder Day; never imports the game.
import * as content from "../../shared/content.js";
import * as safety from "../../shared/safety.js";
import { createSave } from "../../shared/save.js";
import { openSheet } from "../ui/parts/sheet.js";
import { storyPanel } from "../ui/views/story.js";
import { boardPanel } from "../ui/views/board.js";
import { trainingPanel } from "../ui/views/training.js";
import { sillPanel } from "../ui/views/sill.js";
import { creatorsPanel } from "./creators.js";

const styles = Promise.all(["tokens", "ui", "panels", "lodge"].map(name => new Promise((resolve, reject) => {
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = "ui/" + name + ".css";
  link.onload = resolve;
  link.onerror = reject;
  document.head.append(link);
}))).then(() => Promise.all(["site/trophies.css", "site/creators.css"].map(href => new Promise((resolve) => {
  const skin = document.createElement("link");
  skin.rel = "stylesheet";
  skin.href = href;
  skin.onload = resolve;
  skin.onerror = resolve;
  document.head.append(skin);
}))));

// Creators replaces Films on the website; "lodge" aliases to Creators so Our Story's film CTA opens Blaize's section.
const views = {
  creators: creatorsPanel,
  lodge: creatorsPanel,
  story: storyPanel,
  shelf: sillPanel,
  board: boardPanel,
  training: trainingPanel
};

const stack = new Map();
let rootOpener = null;

function announce(message) {
  const activeDialog = document.querySelector("#panels dialog[open]");
  let live = activeDialog?.querySelector(".panel-live");
  if (activeDialog && !live) {
    live = document.createElement("div");
    live.className = "lop-sr panel-live";
    live.setAttribute("role", "status");
    activeDialog.append(live);
  }
  if (live) live.textContent = message;
  const globalStatus = document.querySelector("#status");
  if (globalStatus) globalStatus.textContent = message;
}

const ctx = {
  root: document.querySelector("#panels"),
  content,
  safety,
  save: createSave(),
  flags: {},
  open,
  site: true,
  asset: path => new URL("../../assets/" + path, import.meta.url).href,
  glasses: path => new URL("../assets/glasses/" + path, import.meta.url).href,
  say: announce,
  calm: () => matchMedia("(prefers-reduced-motion: reduce)").matches
};

export function bindSave(sharedSave) {
  if (sharedSave) ctx.save = sharedSave;
}

export async function open(name, props = {}) {
  await styles;
  const key = name === "lodge" ? "creators" : name;
  if (!views[key] || stack.has(key)) return;
  if (!stack.size) {
    rootOpener = props.opener || (document.activeElement?.isConnected ? document.activeElement : null);
  }
  const view = views[key](ctx, props);
  const sheet = openSheet(ctx.root, {
    name: key,
    label: view.label,
    view,
    calm: ctx.calm,
    onClosed: (reason) => {
      stack.delete(key);
      if (reason !== "switch" && !stack.size) {
        const target = rootOpener?.isConnected ? rootOpener : document.querySelector("#hub-title");
        rootOpener = null;
        target?.focus?.({ preventScroll: true });
      }
    }
  });
  view.close = (now, reason) => sheet.close(now, reason);
  stack.set(key, sheet);
}
