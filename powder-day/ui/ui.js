// Powder Day, the interface. mountUI(root, game, { content, safety, save }) and that is the whole surface.
// The contract with the engine is docs/GAME-API.md. This file only decides which view is up, where focus
// goes, and whether movement is calm. Everything you see is in views/ and parts/.
import { h, bin } from "./parts/dom.js";
import { openSheet } from "./parts/sheet.js";
import { titleView } from "./views/title.js";
import { lodgeView, inspectPanel } from "./views/lodge.js";
import { villageView, gameMenu } from "./views/village.js";
import { hudView } from "./views/hud.js";
import { tourPanel } from "./views/tour.js";
import { summitView } from "./views/summit.js";
import { hutView } from "./views/hut.js";
import { finishView } from "./views/finish.js";
import { settingsPanel } from "./views/settings.js";
import { filmsPanel } from "./views/films.js";
import { sillPanel } from "./views/sill.js";
import { storyPanel } from "./views/story.js";
import { boardPanel } from "./views/board.js";
import { trainingPanel } from "./views/training.js";
import { squarePanel, creatorView } from "./views/square.js";

const here = new URL("./", import.meta.url);
const FONTS = "https://fonts.googleapis.com/css2?family=Hanken+Grotesk:wght@400..700&family=Saira:wdth,wght@75..100,500..800&display=swap";

// Loading and title share one ticket, so the ticket stays up while the word on it changes.
const VIEWS = {
  loading: ["title", titleView], title: ["title", titleView], creator: ["creator", creatorView], base: ["village", villageView], lodge: ["lodge", lodgeView], patio: ["patio", lodgeView], lift: ["lift", hudView],
  top: ["summit", summitView], gate: ["hut", hutView], run: ["run", hudView], finish: ["finish", finishView]
};
const PANELS = { tour: tourPanel, inspect: inspectPanel, settings: settingsPanel, lodge: filmsPanel, shelf: sillPanel, story: storyPanel, board: boardPanel, training: trainingPanel, square: squarePanel,
  signpost: gameMenu };
const PLACES = ["lodge", "shelf", "story", "square"]; // village places that open a panel when the camera arrives

export function mountUI(root, game, { content, safety, save, picture = null, flags = {} }) {
  const undo = bin(), state = game.state;
  const live = h("p.lop-sr", { "aria-live": "polite", "aria-atomic": "true" });
  const el = h("div.pd", { "data-touch": (flags.touch !== undefined ? flags.touch : matchMedia("(pointer: coarse)").matches) ? "yes" : "no" }, live);
  undo.on(window, "pointerdown", (e) => { if (e.pointerType === "touch") el.dataset.touch = "yes"; }, { passive: true });
  const styles = ensureStyles(el);
  root.append(el);

  // ---------- calm motion ----------
  const system = matchMedia("(prefers-reduced-motion: reduce)");
  const calm = () => { const m = save.setting("motion"); return m === "reduced" || (m !== "full" && system.matches); };
  const paintMotion = () => { el.dataset.motion = calm() ? "calm" : "full"; };
  paintMotion();
  undo.on(system, "change", paintMotion);
  undo.add(save.on((data, what) => { if (what === "settings" || what === "reset") paintMotion(); }));

  // ---------- talking to screen readers ----------
  // A modal panel makes everything behind it silent, so messages go to the panel that is up.
  let sayTimer = 0;
  const say = (text) => {
    let to = live;
    const up = panels[panels.length - 1];
    if (up) { to = up.el.querySelector("[data-live]"); if (!to) { to = h("p.lop-sr", { "aria-live": "polite", "data-live": true }); up.el.append(to); } }
    clearTimeout(sayTimer);
    to.textContent = "";
    sayTimer = setTimeout(() => { to.textContent = text; }, 60);
  };
  undo.add(() => clearTimeout(sayTimer));

  // ---------- panels ----------
  const panels = [];
  const ctx = {
    game, content, safety, save, picture, flags, calm, say, root: el,
    asset: (path) => new URL("../../assets/" + path, here).href,
    glasses: (path) => new URL("../assets/glasses/" + path, here).href,
    open(name, props = {}) {
      if (panels.some((p) => p.name === name)) return null;
      const view = PANELS[name](ctx, props);
      const p = openSheet(el, {
        name, label: view.label, view, calm,
        onClosed(api, reason) {
          panels.splice(panels.indexOf(api), 1);
          props.onClosed && props.onClosed(reason);
          // The browser gives focus back by itself. If the opener has gone, the view decides.
          if (!panels.length && (!document.activeElement || document.activeElement === document.body)) current && current.view.focus && current.view.focus();
        }
      });
      view.close = (now, reason) => p.close(now, reason);
      panels.push(p);
      return p;
    },
    close: (name) => { const p = panels.find((x) => x.name === name); if (p) p.close(); },
    closeAll: () => { for (const p of [...panels].reverse()) p.close(true, "phase"); }
  };
  // A button that has just been clicked would keep the focus, and the next Space would press it again instead of reaching the skier.
  // In a live run every button lets go at once. On the chair, on foot, or with the run paused or frozen, only a real click does it, so nobody working by keyboard loses their place.
  undo.on(el, "click", (e) => {
    const b = e.target.closest && e.target.closest("button, a");
    if (!b || b.closest("dialog") || !["run", "lift", "patio"].includes(state.phase)) return;
    const riding = state.phase === "run" && !state.hike && !state.paused && !state.frozen;
    if (riding || e.detail !== 0) b.blur();
  }, true);
  function openMenu() {
    const visit = name => {
      panels.find(p => p.name === "signpost")?.close(true, "visit");
      ctx.open(name, { onClosed: reason => { if (reason !== "phase") openMenu(); } });
    };
    ctx.open("signpost", { visit, onClosed: reason => {
      if (reason !== "visit" && reason !== "phase" && state.paused) game.act("pause", { on: false });
    } });
  }
  const menuBtn = h("button.tab.tab--menu", { type: "button", "aria-label": "Game Menu", onclick: () => {
    if (state.frozen) game.act("freeze", { on: false });
    if (["run", "lift"].includes(state.phase)) game.act("pause", { on: true });
    else openMenu();
  } }, "Menu");
  const paintMenu = () => { menuBtn.hidden = ["loading", "title", "creator"].includes(state.phase); };
  paintMenu();
  el.append(menuBtn);

  // ---------- which view is up ----------
  let current = null;
  const show = (phase, from) => {
    const [name, make] = VIEWS[phase] || VIEWS.loading;
    if (current && current.name === name) { current.view.phase && current.view.phase(phase, from); return; }
    ctx.closeAll();
    if (current) retire(current);
    const view = make(ctx, { phase, from, result });
    view.el.classList.add("view");
    view.el.dataset.view = name;
    current = { name, view };
    el.dataset.phase = phase;
    el.append(view.el);
    requestAnimationFrame(() => requestAnimationFrame(() => view.el.classList.add("is-in")));
    if (from !== undefined && view.focus) view.focus(); // on first paint nobody asked us to move focus
    if (view.hello) say(view.hello);
  };
  const going = new Set();
  const retire = ({ view }) => {
    view.el.inert = true;
    view.el.classList.remove("is-in");
    view.el.classList.add("is-out");
    const gone = () => { clearTimeout(t); going.delete(gone); view.destroy && view.destroy(); view.el.remove(); };
    const t = setTimeout(gone, calm() ? 170 : view.leaves || 200);
    going.add(gone);
  };

  // ---------- the engine ----------
  let result = null, ready = false;
  undo.add(game.on("finish", (r) => { result = r; if (current && current.name === "finish") current.view.result && current.view.result(r); }));
  undo.add(game.on("phase", ({ phase, from }) => { if (phase === "run" || phase === "lift") result = null; paintMenu(); if (ready) show(phase, from); }));
  undo.add(game.on("run", ({ words }) => { if (words) say(words); }));
  undo.add(game.on("place", ({ place }) => { if (ready && state.phase === "base") arrive(place); }));
  undo.add(game.on("pause", ({ paused }) => {
    if (!ready) return;
    if (paused) panels.find(p => p.name === "tour")?.close(true, "pause");
    if (paused) openMenu();
    else ctx.closeAll();
  }));

  function arrive(place) {
    if (current && current.view.arrived) current.view.arrived(place);
    if (!PLACES.includes(place)) return;
    ctx.open(place, { onClosed: (reason) => { if (reason !== "phase" && state.phase === "base") game.act("place", { place: "plaza" }); } });
  }

  // ---------- keys. The engine reads its own steering keys, everything else is ours. ----------
  undo.on(window, "keydown", (e) => {
    if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return;
    if (e.target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return;
    if (panels.some(p => p.name === "tour")) return; // Escape belongs to the dialog.
    if (e.key === "?" && !panels.length && state.phase === "run" && !state.paused && !state.frozen && !state.hike) {
      e.preventDefault();
      current?.view.el.querySelector(".tab--tour")?.click();
      return;
    }
    if ((e.key === "m" || e.key === "M") && !panels.length && !state.frozen) { const on = save.setting("sound", !save.setting("sound")); say(on ? "Sound on." : "Sound off."); return; }
    if ((e.key === "r" || e.key === "R") && !state.frozen && (state.phase === "run" || state.phase === "finish") && (!panels.length || state.paused)) { e.preventDefault(); game.act("again"); return; }
    if (state.phase !== "run" && state.phase !== "lift") return;
    const p = e.key === "p" || e.key === "P", esc = e.key === "Escape", f = (e.key === "f" || e.key === "F") && state.phase === "run";
    if (!p && !esc && !f) return;
    if (panels.length && (esc || panels.at(-1).name !== "signpost")) return; // the panel handles its own Escape
    if (f && panels.length) return;
    e.preventDefault();
    if (state.frozen || f) game.act("freeze", { on: !state.frozen });
    else game.act("pause", { on: !state.paused });
  });

  // ---------- go ----------
  let dead = false;
  styles.then(() => {
    if (dead) return;
    ready = true;
    show(state.phase);
    if (state.phase === "base" && state.place && state.place !== "plaza") arrive(state.place);
    if (state.paused) openMenu();
  });

  return {
    destroy() {
      dead = true;
      ctx.closeAll();
      for (const gone of [...going]) gone();
      if (current) { current.view.destroy && current.view.destroy(); current = null; }
      undo.empty();
      el.remove();
    },
    ctx
  };
}

// Adds the stylesheets and the two typefaces if the page has not already linked them, and waits for ours,
// so nobody sees the interface undressed. The fonts are allowed to arrive late.
function ensureStyles(el) {
  const head = document.head, links = [...document.querySelectorAll("link[rel=stylesheet]")];
  const need = (href, ours) => {
    if (links.some((l) => l.href === href || (!ours && l.href.includes("family=Saira")))) return null;
    const l = h("link", { rel: "stylesheet", href });
    head.append(l);
    return ours ? new Promise((ok) => { l.onload = l.onerror = ok; setTimeout(ok, 4000); }) : null;
  };
  need(FONTS, false);
  return Promise.all(["tokens.css", "ui.css", "panels.css", "lodge.css"].map((f) => need(new URL(f, here).href, true)));
}
