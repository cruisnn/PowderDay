import { h, num } from "../parts/dom.js";
import { symbol } from "../parts/symbols.js";
import { firstHeading } from "../parts/sheet.js";
import { thumb } from "./films.js";

const friends = [
  ["Kenta", "Powder Local", "It snowed all night. My tracks from yesterday have completely gone.", "That's Hokkaido for you. I'm heading for the birch glades after breakfast.", "See the snow report", "board"],
  ["Sora", "Film Buff", "Have you seen Blaize's latest film? It's up on the board.", "I came over to check the snow report and ended up watching the whole thing.", "Browse the films", "board"],
  ["Mina", "First Chair Crew", "I've got time for one more lap before lunch. Want to join me?", "Grab your gear outside. I'll meet you at the chair.", "Head to the square", "door"],
  ["Haru", "Sill Collector", "See that row by the window? One shot glass from every mountain.", "I like the ones that tell you where they came from before you read the name.", "See the glasses", "sill"]
];
const button = (label, onclick, cls = "lop-btn") => h("button." + cls, { type: "button", onclick }, label);

function siteDrawer(ctx) {
  const box = h("nav.site-quick-drawer", { "aria-label": "Love of Powder Website", hidden: true },
    button("Films", () => { box.hidden = true; ctx.open("lodge"); }, "site-quick-btn"),
    button("Shot-Glass Sill", () => { box.hidden = true; ctx.open("shelf"); }, "site-quick-btn"),
    button("Our Story", () => { box.hidden = true; ctx.open("story"); }, "site-quick-btn"),
    button("Snow & Board", () => { box.hidden = true; ctx.open("board"); }, "site-quick-btn"),
    button("Close", () => { box.hidden = true; }, "site-quick-btn.site-quick-close"));
  return box;
}

function thumbstick(game) {
  const grip = h("span"), pad = h("div.walk-pad", { "aria-hidden": "true" }, grip);
  let pointer = null;
  function move(e) {
    if (pointer !== e.pointerId) return;
    const r = pad.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2;
    const limit = r.width * .31, scale = Math.max(limit, Math.hypot(x, y));
    grip.style.transform = "translate(" + x * limit / scale + "px," + y * limit / scale + "px)";
    game.act("walk", { x: x / scale, y: -y / scale });
  }
  pad.onpointerdown = e => {
    if (pointer !== null) return;
    pad.setPointerCapture(e.pointerId); pointer = e.pointerId; move(e);
  };
  pad.onpointermove = move;
  pad.onlostpointercapture = e => {
    if (pointer !== e.pointerId) return;
    pointer = null; grip.style.transform = ""; game.act("walk");
  };
  return pad;
}

export function lodgeView(ctx, { phase }) {
  const { game } = ctx, indoor = phase === "lodge", state = game.state;
  const go = id => game.act("interact", { id });
  const prompt = button("", () => go(), "walk-prompt");
  const showPrompt = p => {
    prompt.hidden = !p;
    if (p) prompt.replaceChildren(p.label, h("kbd", null, "E"));
  };
  showPrompt(state.walk?.near || null);
  const heading = h("h1.lop-sign", { tabindex: "-1" }, indoor ? "The Lodge" : state.welcome ? "Welcome to Powder Day" : "Village Square");
  const status = h("span.walk-status", null, "Boots");
  const quick = (id, label, primary = false) => button(label, () => go(id), primary ? "walk-next" : "walk-link");
  const people = h("div.walk-friends", { hidden: true }, friends.map(([name], i) => quick("npc" + i, name)));
  const talk = button("Locals", () => {
    people.hidden = !people.hidden;
    talk.setAttribute("aria-expanded", String(!people.hidden));
  }, "walk-link");
  talk.setAttribute("aria-expanded", "false");

  const openGear = () => ctx.open("square", { swap: true });
  const siteBox = siteDrawer(ctx);
  const siteBtn = button("Love of Powder Site", () => {
    siteBox.hidden = !siteBox.hidden;
    siteBtn.setAttribute("aria-expanded", String(!siteBox.hidden));
  }, "tab.tab--site");
  siteBtn.setAttribute("aria-expanded", "false");

  const welcome = h("div.welcome-card", { hidden: indoor || !state.welcome },
    h("h2.lop-sign", null, "Welcome to Powder Day"),
    h("p", null, "You are at the outdoor Ski and Snowboard Rack. Choose a rider, or play as a guest."),
    button("Create / Select Rider", () => game.act("start"), "lop-btn"),
    button("Play as Guest", () => game.act("guest"), "lop-btn lop-btn--quiet"));
  const leftQuick = h("nav.walk-quick", { "aria-label": "Quick actions", hidden: indoor || state.welcome || !state.readyPlay },
    button("Quick Ride (Chairlift)", () => game.act("ride"), "walk-next"),
    button("Free Roam", () => game.act("roam"), "walk-link"));
  const clipBtn = button(state.walk?.clipped ? "Unclip" : "Clip In", () => game.act("clip"), "tab walk-clip");

  const el = h("section.walk-view", { "aria-label": heading.textContent },
    h("header.walk-head", null, heading, status),
    h("div.walk-tools", null,
      siteBtn,
      button("Rider Gear", openGear, "tab"),
      clipBtn,
      button("Village Signpost", () => game.act("village"), "tab"),
      h("button.tab", { type: "button", "aria-label": "Settings", onclick: () => ctx.open("settings") }, symbol("dial"))),
    siteBox,
    welcome, leftQuick, prompt, thumbstick(game),
    h("div.walk-bottom", null,
      h("p.walk-hint", null, "WASD / arrows to walk   ·   Drag or Q / E to look   ·   Esc closes panels"),
      people,
      h("nav.walk-links", { "aria-label": "Quick visits" },
        quick("board", "Notice Board"),
        indoor ? quick("sill", "Shot Glasses") : quick("rack", "Ski Rack"),
        indoor ? talk : quick("door", "Inside / Outside"),
        button("Rider Gear", openGear, "walk-link"),
        indoor ? quick("door", "Inside / Outside") : null,
        indoor ? button("Chairlift", () => game.act("ride"), "walk-next") : quick("lift", "Chairlift", true))));

  const show = id => {
    if (state.phase !== phase) return;
    el.hidden = !!id;
    if (!id) return;
    people.hidden = true;
    talk.setAttribute("aria-expanded", "false");
    siteBox.hidden = true;
    siteBtn.setAttribute("aria-expanded", "false");
    ctx.open("inspect", { id, onClosed: reason => {
      if (reason !== "phase" && state.phase === phase && state.inspect === id) game.act("back");
    } });
  };
  const paintClip = on => {
    status.textContent = on ? "Clipped in" : state.carry ? "Carrying gear" : "Boots";
    clipBtn.textContent = on ? "Unclip" : "Clip In";
  };
  paintClip(!!state.walk?.clipped);
  const paintWelcome = () => {
    welcome.hidden = indoor || !state.welcome;
    leftQuick.hidden = indoor || !!state.welcome || !state.readyPlay;
    heading.textContent = indoor ? "The Lodge" : state.welcome ? "Welcome to Powder Day" : "Village Square";
  };
  const off = [
    game.on("prompt", showPrompt),
    game.on("inspect", show),
    game.on("clip", paintClip),
    game.on("welcome", paintWelcome),
    game.on("phase", paintWelcome)
  ];
  if (state.inspect) show(state.inspect);
  paintWelcome();
  return { el, focus: () => heading.focus?.({ preventScroll: true }), destroy: () => off.forEach(f => f()) };
}

function board(ctx) {
  const { DAILY_REPORT: r, FILMS, LINKS } = ctx.content;
  const films = h("div.notice-films");
  for (const f of FILMS) {
    const screen = h("div.notice-screen");
    const play = () => {
      const frame = h("iframe", { title: f.title, src: f.embed, allow: "autoplay; encrypted-media; picture-in-picture; fullscreen", allowfullscreen: true, referrerpolicy: "strict-origin-when-cross-origin" });
      screen.replaceChildren(frame); frame.focus();
    };
    const poster = button([thumb(f, "notice-thumb", true), symbol("play"), h("span", null, f.length)], play, "notice-play");
    poster.setAttribute("aria-label", "Play " + f.title);
    screen.append(poster);
    films.append(h("article", null, screen, button(f.title, play, "notice-title"), h("a", { href: f.url, target: "_blank", rel: "noopener noreferrer" }, "YouTube")));
  }
  const stats = [["New snow", r.newSnowCm + " cm"], ["Base", r.baseCm + " cm"], ["Air", r.temperatureC + "°C"], ["Wind", r.wind]];
  return h("div.notice-content", null,
    h("section.notice-weather", null,
      h("h3", null, "Daily Snow Report"), h("p", null, r.date, r.sample ? " · Fictional sample" : ""),
      h("dl", null, stats.map(([key, value]) => h("div", null, h("dt", null, key), h("dd.lop-num", null, value)))),
      h("p", null, h("strong", null, "Avalanche note. "), r.avalanche),
      h("small", null, r.slot)),
    h("h3", null, "Blaize Kelly's films"), h("p", null, FILMS[0].credit),
    h("nav.notice-channels", null, ["instagram", "youtube", "linktree"].map(key => h("a", { href: LINKS[key].url, target: "_blank", rel: "noopener noreferrer" }, LINKS[key].label))),
    films);
}

function sill(ctx) {
  const { content, save } = ctx, all = [content.TROPHY.home, ...content.RESORTS];
  const detail = h("section.glass-detail", { "aria-live": "polite" });
  const rail = h("div.glass-rail", { role: "group", "aria-label": "Mountains" });
  const art = g => h("img", { src: ctx.glasses(g.id + ".webp"), alt: "", width: 90, height: 120, draggable: "false" });
  const select = g => {
    for (const el of rail.children) {
      el.setAttribute("aria-pressed", String(el.dataset.id === g.id));
      el.classList.toggle("collected", save.hasGlass(el.dataset.id));
    }
    const has = save.hasGlass(g.id);
    const toggle = button(has ? "Remove from sill" : "Add to sill", () => {
      save.toggleGlass(g.id); select(g); detail.querySelector("button")?.focus?.({ preventScroll: true });
    });
    detail.replaceChildren(art(g), h("div", null, h("h3", null, g.name),
      h("p", null, g.where, g.high ? " · " + num(g.high) + " m" : ""),
      h("p", null, g.id === "home" ? content.TROPHY.story.join(" ") : g.note)),
      h("div", null, toggle, h("small", null, all.filter(x => save.hasGlass(x.id)).length + " of " + all.length + " on the sill")));
  };
  all.forEach(g => {
    const b = button([art(g), g.name], () => select(g), "glass-pick");
    b.dataset.id = g.id; rail.append(b);
  });
  const along = n => rail.scrollBy?.({ left: n * rail.clientWidth * .77, behavior: ctx.calm?.() ? "auto" : "smooth" });
  select(all[0]);
  const prev = button(symbol("left"), () => along(-1), "rail-arrow"), next = button(symbol("right"), () => along(1), "rail-arrow");
  prev.setAttribute("aria-label", "Previous glasses"); next.setAttribute("aria-label", "More glasses");
  return h("div", null,
    h("p.hub-sync-pill.inspect-sync", null, "Synced with the Love of Powder Website"),
    detail,
    h("div.glass-row", null, prev, rail, next));
}

export function inspectPanel(ctx, { id }) {
  const { game } = ctx;
  const npc = id.startsWith("npc") ? friends[Number(id.slice(3))] : null;
  const title = id === "board" ? "Notice Board" : id === "sill" ? "Shot Glasses" : id === "rack" ? "Ski & Snowboard Rack" : npc[0];
  const view = { label: title, small: true };
  const back = button("Step Back", () => view.close(), "step-back");
  let body;
  if (id === "board") body = board(ctx);
  else if (id === "sill") body = sill(ctx);
  else if (id === "rack") {
    const clip = button("", () => game.act("clip"));
    const park = button("", () => game.act("park"));
    const update = on => {
      clip.textContent = on ? "Unclip Boots" : "Clip In";
      park.textContent = game.state.gearParked ? "Pick Up Gear" : "Park Gear on Rack";
    };
    update(!!game.state.walk?.clipped); view.destroy = game.on("clip", update);
    body = h("div.rack-actions", null, clip, park,
      button("Swap Gear / Colours", () => { game.act("gear"); ctx.open("square", { swap: true }); }, "lop-btn.lop-btn--quiet"));
  } else {
    const openPanel = (name) => () => { view.close(true); ctx.open(name); };
    body = h("div.friend-lines", null,
      h("span.speaker-badge", null, npc[0] + " · " + npc[1]),
      h("p", null, npc[2]),
      h("p", null, npc[3]),
      h("div.friend-actions", null,
        button("Open Snow Report", openPanel("board"), "lop-btn"),
        button("Watch Blaize's Films", openPanel("lodge"), "lop-btn.lop-btn--quiet"),
        button("View Shot Glasses", openPanel("shelf"), "lop-btn.lop-btn--quiet"),
        button("Head to Chairlift", () => { view.close(true); game.act("ride"); }, "lop-btn.lop-btn--quiet"),
        button(npc[4], () => { view.close(true); game.act("interact", { id: npc[5] }); }, "step-back")));
  }
  view.el = h("div.inspect-card", { "data-kind": id }, h("header", null, firstHeading("h2", "lop-title", title), back), body);
  return view;
}
