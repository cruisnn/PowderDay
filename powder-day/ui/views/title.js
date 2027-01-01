// Website-first 3D interactive Love of Powder hub floating over the live mountain backdrop.
// Visitors can jump straight into Films, Shot-Glass Sill, Our Story, or Snow & Board in 1 click,
// or open Powder Day to ride the chairlift, customise a rider, or roam the village and lodge.
import { h, num } from "../parts/dom.js";
import { symbol } from "../parts/symbols.js";
import { thumb } from "./films.js";

const MOODS = [
  ["bluebird", "Crisp Bluebird"],
  ["storm", "Storm Powder"],
  ["dusk", "Alpenglow Dusk"]
];

export function titleView(ctx, { phase }) {
  const { game, content, save } = ctx, off = [];
  const totalGlasses = content.RESORTS.length;
  const featuredFilm = content.FILMS[0];
  const report = content.DAILY_REPORT;

  const glassCountText = () => {
    const n = content.RESORTS.filter((r) => save.hasGlass(r.id)).length;
    return n + " of " + totalGlasses + " glasses";
  };

  let ready = phase === "title";
  let cleanMode = false;
  let launcherOpen = false;
  let mood = "bluebird";

  // Top nav controls
  const dropWord = h("span.hub-drop-word", null, ready ? "Powder Day" : "Loading");
  const dropPct = h("span.hub-drop-pct.lop-num", null, ready ? "" : "0%");
  const dropBtn = h("button.hub-cta", {
    type: "button",
    "aria-expanded": "false",
    "aria-controls": "hub-launcher",
    onclick: () => toggleLauncher()
  }, dropWord, dropPct, symbol("down"));

  const cleanBtn = h("button.hub-chip.hub-clean-btn", {
    type: "button",
    "aria-pressed": "false",
    onclick: () => {
      cleanMode = !cleanMode;
      el.setAttribute("data-clean", cleanMode ? "yes" : "no");
      cleanBtn.setAttribute("aria-pressed", String(cleanMode));
      cleanBtn.textContent = cleanMode ? "Show Site" : "Hide UI";
      if (cleanMode && launcherOpen) toggleLauncher(false);
    }
  }, "Hide UI");

  const shortMood = {bluebird: "Bluebird", storm: "Storm", dusk: "Dusk"};
  const moodButtons = MOODS.map(([id, label]) =>
    h("button.hub-chip.hub-mood-btn", {
      type: "button",
      "data-mood-opt": id,
      "aria-label": label,
      "aria-pressed": String(id === mood),
      onclick: () => setMood(id)
    }, h("span.hub-long", null, label), h("span.hub-short", null, shortMood[id]))
  );

  function setMood(next) {
    mood = next;
    el.setAttribute("data-mood", next);
    for (const btn of moodButtons) {
      btn.setAttribute("aria-pressed", String(btn.dataset.moodOpt === next));
    }
  }

  // Non-blocking preload corner pill while the 3D scene streams in
  const preloadPct = h("span.lop-num", null, "0%");
  const preloadBar = h("span.hub-preload-fill");
  const preloadPill = h("div.hub-preload-pill", {
    role: "progressbar",
    "aria-label": "3D mountain loading progress",
    "aria-valuemin": 0,
    "aria-valuemax": 100,
    "aria-valuenow": 0,
    hidden: ready
  }, h("span.hub-preload-label", null, "Mountain ", preloadPct), h("span.hub-preload-track", null, preloadBar));

  // Powder Day launcher
  function goGame(action) {
    if (!ready) {
      ctx.say?.("The mountain is loading. You can watch the films while you wait.");
      return;
    }
    if (action === "village") {
      game.act("welcome");
      game.act("village");
      return;
    }
    game.act(action);
  }

  const launcher = h("div.hub-launcher", {
    id: "hub-launcher",
    role: "region",
    "aria-label": "Drop into Powder Day",
    hidden: true
  },
    h("div.hub-launcher-head", null,
      h("span.lop-sign", null, "Powder Day"),
      h("button.hub-launcher-close", { type: "button", "aria-label": "Close launcher", onclick: () => toggleLauncher(false) }, "Close ", symbol("close"))),
    h("div.hub-launcher-grid", null,
      h("button.hub-launch-card.hub-launch-card--primary", { type: "button", onclick: () => goGame("ride") },
        symbol("chair"),
        h("span.hub-launch-title", null, "Ride the Chairlift"),
        h("span.hub-launch-sub", null, "Head straight to the summit runs")),
      h("button.hub-launch-card", { type: "button", onclick: () => goGame("start") },
        symbol("dial"),
        h("span.hub-launch-title", null, "Customize Rider"),
        h("span.hub-launch-sub", null, "Skis, board, outfits, cape and stance")),
      h("button.hub-launch-card", { type: "button", onclick: () => goGame("welcome") },
        symbol("groomed"),
        h("span.hub-launch-title", null, "Village & Lodge Free Roam"),
        h("span.hub-launch-sub", null, "Walk the patio, rack and 3D lodge")),
      h("button.hub-launch-card", { type: "button", onclick: () => goGame("village") },
        symbol("park"),
        h("span.hub-launch-title", null, "Village Signpost"),
        h("span.hub-launch-sub", null, "Jump between mountain spots and site"))));

  function toggleLauncher(force) {
    launcherOpen = force === undefined ? !launcherOpen : force;
    launcher.hidden = !launcherOpen;
    dropBtn.setAttribute("aria-expanded", String(launcherOpen));
    if (launcherOpen && cleanMode) {
      cleanMode = false;
      el.setAttribute("data-clean", "no");
      cleanBtn.setAttribute("aria-pressed", "false");
      cleanBtn.textContent = "Hide UI";
    }
  }

  // Live hero preview cards
  const glassStat = h("strong.hub-card-metric.lop-num", null, glassCountText());
  const filmMedia = h("div.hub-card-media", null,
    h("span.hub-card-play", { "aria-hidden": "true" }, symbol("play")),
    h("span.hub-card-tag", null, content.FILMS.length + " films"));
  const filmsCard = h("button.hub-card.hub-card--film", {
    type: "button",
    onclick: () => ctx.open("lodge")
  },
    filmMedia,
    h("div.hub-card-body", null,
      h("span.hub-card-eyebrow", null, "Blaize Kelly Films"),
      h("strong.hub-card-title", null, featuredFilm.title),
      h("span.hub-card-note", null, "Watch the film")));

  const sillCard = h("button.hub-card", {
    type: "button",
    onclick: () => ctx.open("shelf")
  },
    h("div.hub-card-body", null,
      h("span.hub-card-eyebrow", null, "The Windowsill Passport"),
      glassStat,
      h("span.hub-card-note", null, "Track every mountain skied worldwide"),
      h("span.hub-sync-pill", null, "View collection")));

  const snowCard = h("button.hub-card", {
    type: "button",
    onclick: () => ctx.open("board")
  },
    h("div.hub-card-body", null,
      h("span.hub-card-eyebrow", null, "Today's Mountain & Snow"),
      h("strong.hub-card-metric.lop-num", null, report.newSnowCm + " cm new · " + report.temperatureC + "°C"),
      h("span.hub-card-note", null, report.baseCm + " cm base · Wind " + report.wind + (report.sample ? " · Sample" : "")),
      h("span.hub-card-link", null, "Open Snow Report & Noticeboard")));

  // Persistent frosted alpine website header
  const header = h("header.hub-header", { role: "banner" },
    h("a.hub-brand", {
      href: "#top",
      onclick: (e) => { e.preventDefault(); toggleLauncher(false); }
    },
      h("img.hub-logo", { src: ctx.asset("brand/wordmark.svg"), alt: "Love of Powder", width: 1988, height: 361 })),
    h("nav.hub-nav", { "aria-label": "Website sections" },
      h("button.hub-nav-link", { type: "button", onclick: () => ctx.open("lodge") }, "Films"),
      h("button.hub-nav-link", { type: "button", onclick: () => ctx.open("shelf") }, "Shot-Glass Sill"),
      h("button.hub-nav-link", { type: "button", onclick: () => ctx.open("story") }, "Our Story"),
      h("button.hub-nav-link", { type: "button", onclick: () => ctx.open("board") }, "Snow & Board")),
    h("div.hub-header-actions", null,
      h("button.hub-icon-btn", {
        type: "button",
        "aria-label": "Settings",
        onclick: () => ctx.open("settings")
      }, symbol("dial")),
      dropBtn));

  const hero = h("div.hub-hero", null,
    h("div.hub-hero-copy", null,
      h("p.hub-eyebrow", null, "Blaize Kelly / Ski films"),
      h("h1.hub-title.lop-headline", { tabindex: "-1" }, "Love of Powder"),
      h("div.hub-hero-ctas", null,
        h("button.lop-btn.hub-primary-btn", { type: "button", onclick: () => ctx.open("lodge") }, symbol("play"), "Watch films"),
        h("button.lop-btn.lop-btn--quiet.hub-secondary-btn", { type: "button", onclick: () => ctx.open("story") }, "Our story"))));
  const cards = h("div.hub-cards", { role: "region", "aria-label": "Explore Love of Powder" }, filmsCard, sillCard, snowCard);

  const toolbar = h("div.hub-canvas-bar", { role: "group", "aria-label": "3D backdrop controls" },
    h("div.hub-moods", { role: "group", "aria-label": "Backdrop mood" }, moodButtons),
    cleanBtn);

  const tint = h("div.hub-mood-tint", { "aria-hidden": "true" });

  const el = h("section.hub", {
    "aria-label": "Love of Powder",
    "data-mood": mood,
    "data-clean": "no",
    "data-arrival": "waiting",
    "data-ready": ready ? "yes" : "no"
  },
    tint,
    h("div.hub-stage", null,
      header,
      launcher,
      h("main.hub-main", { id: "top" }, hero),
      h("footer.hub-footer", null,
        toolbar,
        preloadPill,
        h("button.hub-more", { type: "button", onclick: () => cards.scrollIntoView({ block: "end", behavior: ctx.calm() ? "instant" : "smooth" }) },
          "Explore", symbol("down")),
        h("p.hub-key-hint", null, "Hokkaido, Japan"))),
    cards);

  const paintLoad = (p) => {
    const pc = Math.round(Math.max(0, Math.min(1, p || 0)) * 100);
    preloadPct.textContent = pc + "%";
    preloadPill.setAttribute("aria-valuenow", String(pc));
    if (preloadBar.style) preloadBar.style.width = pc + "%";
    if (!ready) dropPct.textContent = pc + "%";
  };

  // The ski spray cues the reveal. Keep navigation live even if the 3D
  // scene is paused or we're running the standalone site preview.
  let fallback;
  const reveal = () => {
    clearTimeout(fallback);
    el.setAttribute("data-arrival", "shown");
  };
  off.push(game.on("reveal", reveal), () => clearTimeout(fallback));

  const setReady = (announce) => {
    // Direct runs also create this view briefly behind the loading screen.
    // Request the poster only if the player actually reaches the title.
    filmMedia.append(thumb(featuredFilm, "hub-card-thumb", true));
    if (typeof window === "undefined" || ctx.calm?.()) reveal();
    else if (!game.S) fallback = setTimeout(reveal, 700);
    ready = true;
    paintLoad(1);
    el.classList.add("is-ready");
    el.setAttribute("data-ready", "yes");
    preloadPill.hidden = true;
    dropWord.textContent = "Powder Day";
    dropPct.textContent = "";
    if (announce) ctx.say?.("Powder Day is ready.");
  };

  if (ready) {
    setReady(false);
  } else {
    paintLoad(game.state.loaded || 0);
    off.push(game.on("load", ({ p }) => paintLoad(p)));
  }

  off.push(save.on((_, what) => {
    if (what === "glasses" || what === "reset") glassStat.textContent = glassCountText();
  }));

  if (typeof addEventListener === "function" && typeof removeEventListener === "function") {
    const onKey = (e) => {
      if (e.key === "Escape" && ready) reveal();
      if (e.key === "Escape" && launcherOpen) {
        e.preventDefault();
        toggleLauncher(false);
        dropBtn.focus?.();
      }
    };
    addEventListener("keydown", onKey);
    off.push(() => removeEventListener("keydown", onKey));
  }

  return {
    el,
    leaves: 260,
    phase(p) { if (p === "title" && !ready) setReady(true); },
    focus: () => el.querySelector(".hub-title")?.focus?.({ preventScroll: true }),
    destroy: () => off.forEach((f) => f())
  };
}
