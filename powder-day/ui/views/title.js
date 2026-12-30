// Website-first 3D interactive Love of Powder hub floating over the live mountain backdrop.
// Visitors can jump straight into Films, Shot-Glass Sill, Our Story, or Snow & Board in 1 click,
// or open Drop In to ride the chairlift, customise a rider, or roam the village and lodge.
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
  const dropWord = h("span.hub-drop-word", null, ready ? "Drop In" : "3D Loading");
  const dropPct = h("span.hub-drop-pct.lop-num", null, ready ? "" : "0%");
  const dropBtn = h("button.hub-cta", {
    type: "button",
    "aria-expanded": "false",
    "aria-controls": "hub-launcher",
    onclick: () => toggleLauncher()
  }, dropWord, dropPct, symbol("down"));

  const gearNav = h("button.hub-nav-link", {
    type: "button",
    onclick: () => goGame("start")
  }, "Rider Gear");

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

  const moodButtons = MOODS.map(([id, label]) =>
    h("button.hub-chip.hub-mood-btn", {
      type: "button",
      "data-mood-opt": id,
      "aria-pressed": String(id === mood),
      onclick: () => setMood(id)
    }, label)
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
  }, h("span.hub-preload-label", null, "3D Mountain loading ", preloadPct), h("span.hub-preload-track", null, preloadBar));

  // Drop In quick-launch drawer (non-intrusive)
  function goGame(action) {
    if (!ready) {
      ctx.say?.("Still loading the 3D mountain. All website sections are ready now.");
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
      h("span.lop-sign", null, "Drop into the 3D Mountain"),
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
  const progressMeta = h("span.lop-num", null,
    save.data.rides + (save.data.rides === 1 ? " ride" : " rides") + " · " + save.stampCount() + " of 5 stamps");

  const filmsCard = h("button.hub-card.hub-card--film", {
    type: "button",
    onclick: () => ctx.open("lodge")
  },
    h("div.hub-card-media", null,
      thumb(featuredFilm, "hub-card-thumb", true),
      h("span.hub-card-play", { "aria-hidden": "true" }, symbol("play")),
      h("span.hub-card-tag", null, content.FILMS.length + " films")),
    h("div.hub-card-body", null,
      h("span.hub-card-eyebrow", null, "Blaize Kelly Films"),
      h("strong.hub-card-title", null, featuredFilm.title),
      h("span.hub-card-note", null, "Open cinema theater · Hokkaido & deep powder")));

  const sillCard = h("button.hub-card", {
    type: "button",
    onclick: () => ctx.open("shelf")
  },
    h("div.hub-card-body", null,
      h("span.hub-card-eyebrow", null, "The Windowsill Passport"),
      glassStat,
      h("span.hub-card-note", null, "Track every mountain skied worldwide"),
      h("span.hub-sync-pill", null, "Synced with the 3D Lodge")));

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
      h("button.hub-nav-link", { type: "button", onclick: () => ctx.open("board") }, "Snow & Board"),
      gearNav),
    h("div.hub-header-actions", null,
      h("button.hub-icon-btn", {
        type: "button",
        "aria-label": "Settings",
        onclick: () => ctx.open("settings")
      }, symbol("dial")),
      dropBtn));

  const hero = h("div.hub-hero", null,
    h("div.hub-hero-copy", null,
      h("p.hub-eyebrow", null, "Hokkaido Films · Resort Passport · Live 3D Mountain"),
      h("h1.hub-title.lop-headline", { tabindex: "-1" }, "Love of Powder"),
      h("p.hub-subtitle", null, "Explore Blaize Kelly's films, track 29 resort shot glasses, read our story, and check today's snow report right over the live 3D peaks. Drop into Powder Day whenever you feel like a lap."),
      h("div.hub-hero-ctas", null,
        h("button.lop-btn.hub-primary-btn", { type: "button", onclick: () => toggleLauncher(true) }, "Drop In (Play Powder Day)"),
        h("button.lop-btn.lop-btn--quiet.hub-secondary-btn", { type: "button", onclick: () => ctx.open("lodge") }, "Watch Films"),
        h("button.lop-btn.lop-btn--quiet.hub-secondary-btn", { type: "button", onclick: () => ctx.open("shelf") }, "Open Shot-Glass Sill")),
      h("div.hub-meta-row", null,
        h("span.hub-sync-pill", null, "Live 3D Lodge synced"),
        progressMeta)),
    h("div.hub-cards", { role: "region", "aria-label": "Explore Love of Powder" }, filmsCard, sillCard, snowCard));

  const toolbar = h("div.hub-canvas-bar", { role: "group", "aria-label": "3D backdrop controls" },
    h("div.hub-moods", { role: "group", "aria-label": "Backdrop mood" }, moodButtons),
    cleanBtn);

  const tint = h("div.hub-mood-tint", { "aria-hidden": "true" });

  const el = h("section.hub", {
    "aria-label": "Love of Powder",
    "data-mood": mood,
    "data-clean": "no",
    "data-ready": ready ? "yes" : "no"
  },
    tint,
    header,
    launcher,
    h("main.hub-main", { id: "top" }, hero),
    h("footer.hub-footer", null,
      toolbar,
      preloadPill,
      h("p.hub-key-hint", null, "Press ", h("kbd", null, "Esc"), " to close any open panel")));

  const paintLoad = (p) => {
    const pc = Math.round(Math.max(0, Math.min(1, p || 0)) * 100);
    preloadPct.textContent = pc + "%";
    preloadPill.setAttribute("aria-valuenow", String(pc));
    if (preloadBar.style) preloadBar.style.width = pc + "%";
    if (!ready) dropPct.textContent = pc + "%";
  };

  const setReady = (announce) => {
    ready = true;
    paintLoad(1);
    el.classList.add("is-ready");
    el.setAttribute("data-ready", "yes");
    preloadPill.hidden = true;
    dropWord.textContent = "Drop In";
    dropPct.textContent = "";
    gearNav.removeAttribute("aria-disabled");
    if (announce) ctx.say?.("3D mountain ready. Click Drop In anytime to play Powder Day.");
  };

  if (ready) {
    setReady(false);
  } else {
    gearNav.setAttribute("aria-disabled", "true");
    paintLoad(game.state.loaded || 0);
    off.push(game.on("load", ({ p }) => paintLoad(p)));
  }

  off.push(save.on((_, what) => {
    if (what === "glasses" || what === "reset") glassStat.textContent = glassCountText();
    if (what === "rides" || what === "stamps" || what === "reset") {
      progressMeta.textContent = save.data.rides + (save.data.rides === 1 ? " ride" : " rides") + " · " + save.stampCount() + " of 5 stamps";
    }
  }));

  if (typeof addEventListener === "function" && typeof removeEventListener === "function") {
    const onKey = (e) => {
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
