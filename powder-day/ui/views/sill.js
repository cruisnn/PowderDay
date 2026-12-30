// 7.10 The window sill. Every trip, one shot glass.
// Includes region filter + search, collection progress bar, 3D Lodge sync indicator, and shareable passport copy.
import { h, draw, num, seeded } from "../parts/dom.js";
import { symbol, STAMPS } from "../parts/symbols.js";
import { inkStamp, stampSlots, tickStamp } from "../parts/things.js";
import { drawnGlass, drawnGhost, loadManifest } from "../parts/glass.js";
import { closeButton, firstHeading } from "../parts/sheet.js";

// Night outside: stars, two lines of hills, a few lights on in the valley. Drawn once, never moves.
function night() {
  const r = seeded("sill night"), p = (n) => n.toFixed(1);
  let stars = "", lights = "";
  for (let i = 0; i < 150; i++) stars += `<circle cx="${p(r() * 1600)}" cy="${p(r() * r() * 520)}" r="${p(0.6 + r() * r() * 1.9)}" opacity="${p(0.35 + r() * 0.65)}"/>`;
  for (let i = 0; i < 60; i++) { const row = Math.floor(r() * 4); lights += `<circle cx="${p(600 + r() * (420 - row * 40) + row * 30)}" cy="${p(596 + row * 13 + r() * 5)}" r="${p(1 + r() * 1.300)}" opacity="${p(0.5 + r() * 0.5)}"/>`; }
  const hill = (y, amp, seed) => { const q = seeded(seed); let d = `M0 700V${y}`; for (let x = 0; x <= 1600; x += 80) d += `Q${x + 40} ${p(y - amp * q())} ${x + 80} ${p(y - amp * q() * 0.55)}`; return d + "V700z"; };
  return draw(`<svg class="sill-night" viewBox="0 0 1600 700" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="nightsky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B1017"/><stop offset=".5" stop-color="#0D1E31"/><stop offset="1" stop-color="#1B3A58"/></linearGradient></defs>
    <path d="M0 0h1600v700H0z" fill="url(#nightsky)"/><g fill="#fff">${stars}</g>
    <path d="${hill(560, 90, "far hill")}" fill="#16304B"/><path d="${hill(650, 60, "near hill")}" fill="#0D1E31"/><g fill="#E2EEF7">${lights}</g></svg>`);
}

function bank(cls, seed, top, dip) {
  const r = seeded(seed); let d = `M0 60V${top}`;
  for (let x = 0; x < 1600; x += 100) d += `q50 ${(-dip * r()).toFixed(1)} 100 ${((r() - 0.5) * 3).toFixed(1)}`;
  return draw(`<svg class="${cls}" viewBox="0 0 1600 60" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><path d="${d}V60z" fill="currentColor"/></svg>`);
}

export function buildPassportText(content, save) {
  const picked = content.RESORTS.filter((r) => save.hasGlass(r.id));
  if (!picked.length) return "Love of Powder Resort Passport: 0 of " + content.RESORTS.length + " resorts collected so far.";
  return "Love of Powder Resort Passport (" + picked.length + " of " + content.RESORTS.length + "): " + picked.map((r) => r.name).join(", ");
}

export function sillPanel(ctx) {
  const { content, save } = ctx, T = content.TROPHY, off = [], view = { label: T.ask };
  const total = content.RESORTS.length, known = new Set(content.RESORTS.map((r) => r.id));
  const count = () => save.data.glasses.filter((id) => known.has(id)).length;
  const inRegion = (k) => content.RESORTS.filter((r) => r.region === k);
  let pics = null, chosen = null, lodge = null;
  let activeFilter = "all";
  let searchText = "";

  // ---------- the swing tag that tells you about one glass ----------
  const tag = h("div.swing", { id: "swing" });
  const tell = (g) => {
    chosen = g;
    const home = g.id === "home", has = home ? save.gateUnlocked() : save.hasGlass(g.id);
    tag.replaceChildren(...[h("span.swing-hole", { "aria-hidden": "true" }),
      h("h3.swing-name", null, g.name),
      h("p.swing-where", null, g.where, g.high ? h("span.swing-high", null, h("b.lop-num", null, num(g.high)), " m at the top") : null),
      h("p.swing-note", null, g.note),
      home ? h("p.swing-state", null, save.stampCount() + " of 5 stamps") : h("p.swing-state", null, has ? "On your shelf." : T.empty),
      has ? inkStamp({ big: home ? "Gate" : "Skied", ring: "Love of Powder    Powder Day    ", seed: g.id, cls: "swing-ink" }) : null].filter(Boolean));
    for (const b of line.querySelectorAll?.(".glass") || []) b.classList.toggle("is-told", b.dataset.id === g.id);
  };

  // ---------- one glass ----------
  const art = (g) => {
    const full = h("span.glass-full"), ghost = h("span.glass-ghost"), el = h("span.glass-art", { "aria-hidden": "true" }, ghost, full);
    const fill = () => {
      const got = pics && pics.glasses[g.id];
      const pic = (src, drawn) => { const i = h("img", { src: ctx.glasses(src), alt: "", width: 360, height: 480, decoding: "async", draggable: "false" }); i.onerror = () => i.replaceWith(drawn()); return i; };
      full.replaceChildren(got && got.img ? pic(got.img, () => drawnGlass(g.id, g.name)) : drawnGlass(g.id, g.name));
      if (got && got.spill) el.style?.setProperty?.("--spill", got.spill);
      ghost.replaceChildren(pics && pics.ghost ? pic(pics.ghost, drawnGhost) : drawnGhost());
    };
    fill();
    return { el, fill };
  };
  const arts = [];
  const glass = (g) => {
    const a = art(g); arts.push(a);
    const home = g.id === "home", place = h("span.glass-tick", { "aria-hidden": "true" });
    const slots = home ? stampSlots(save) : null;
    const b = h("button.glass", { type: "button", "data-id": g.id, class: home ? "glass--home" : "", tabindex: "-1", "aria-describedby": "gd-" + g.id,
      onfocus: () => { if (chosen !== g) tell(g); },
      onpointerenter: (e) => { if (e.pointerType === "mouse" && chosen !== g) tell(g); },
      onclick: () => {
        rove(b);
        if (home) { tell(g); return; }
        const on = save.toggleGlass(g.id);
        b.classList?.toggle?.("just", on);
        tell(g);
        applyFilter();
        ctx.say?.(g.name + (on ? " is on your shelf. " : " is off your shelf. ") + count() + " of " + total + ".");
      } },
      a.el,
      h("span.glass-label", null, h("span.glass-name", null, g.name), home ? slots.el : place));
    const about = h("span", { hidden: true, id: "gd-" + g.id }, [g.where, g.high ? num(g.high) + " metres at the top" : "", g.note, home ? save.stampCount() + " of 5 stamps: " + (STAMPS.filter(([i]) => save.hasStamp(i)).map((s) => s[1]).join(", ") || "none yet") : ""].filter(Boolean).map((x) => x.replace(/\.$/, "")).join(". ") + ".");
    const paint = () => {
      const has = home ? save.gateUnlocked() : save.hasGlass(g.id);
      b.classList?.toggle?.("is-full", has);
      if (home) slots.paint(); else { b.setAttribute("aria-pressed", String(has)); place.replaceChildren(has ? tickStamp() : ""); }
    };
    paint();
    return { li: h("li", null, b, about), b, g, paint };
  };

  // ---------- the line ----------
  const homeGlass = glass(T.home);
  const homeGroup = h("ul.line-group", { "aria-label": "This mountain", "data-region": "home" }, homeGlass.li);
  const groups = Object.entries(content.REGIONS).map(([k, name]) => ({ k, name, list: inRegion(k).map(glass) })).filter((g) => g.list.length);
  const every = [homeGlass, ...groups.flatMap((g) => g.list)];
  const tally = (k) => { const l = inRegion(k); return l.filter((r) => save.hasGlass(r.id)).length + " of " + l.length; };
  const emptyNote = h("p.sill-empty", { hidden: true }, "No shot glasses match this filter yet.");

  const groupEls = groups.map((g) => {
    g.count = h("span.lop-num", null, tally(g.k));
    const ul = h("ul.line-group", { "aria-label": g.name, "data-region": g.k },
      h("li.stake", { role: "presentation" }, h("span.stake-plate", null, h("span.lop-sign", null, g.name), g.count)),
      g.list.map((x) => x.li));
    g.ul = ul;
    return ul;
  });

  const line = h("div.line-scroll", { role: "toolbar", "aria-label": "Shot glasses. Left and right to move, Enter to tick one." },
    homeGroup,
    groupEls,
    emptyNote);

  const rove = (b) => { for (const x of every) x.b.tabIndex = x.b === b ? 0 : -1; };
  line.addEventListener("keydown", (e) => {
    const visible = every.filter((x) => !x.li.hidden);
    const at = visible.findIndex((x) => x.b === document.activeElement), step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (at < 0 || (!step && e.key !== "Home" && e.key !== "End")) return;
    e.preventDefault();
    const to = visible[e.key === "Home" ? 0 : e.key === "End" ? visible.length - 1 : Math.max(0, Math.min(visible.length - 1, at + step))];
    if (!to) return;
    rove(to.b); to.b.focus?.({ preventScroll: true });
    goTo(where(to.b) - ((line.clientWidth || 0) - (to.b.offsetWidth || 0)) / 2, !step);
  });

  const where = (e) => {
    if (!e.getBoundingClientRect || !line.getBoundingClientRect) return 0;
    return (line.scrollLeft || 0) + e.getBoundingClientRect().left - line.getBoundingClientRect().left;
  };
  let landing = 0;
  const goTo = (left, now) => {
    const from = line.scrollLeft || 0;
    clearTimeout(landing);
    line.scrollTo?.({ left, behavior: now || ctx.calm?.() ? "auto" : "smooth" });
    landing = setTimeout(() => { if (line.scrollLeft === from) line.scrollTo?.({ left }); }, 350);
  };
  off.push(() => clearTimeout(landing));
  const along = (dir) => goTo((line.scrollLeft || 0) + dir * (line.clientWidth || 400) * 0.8);
  const back = h("button.along.along--l", { type: "button", "aria-label": "Along the shelf, left", tabindex: "-1", onclick: () => along(-1) }, symbol("left"));
  const on = h("button.along.along--r", { type: "button", "aria-label": "Along the shelf, right", tabindex: "-1", onclick: () => along(1) }, symbol("right"));

  // ---------- region filter pills + search ----------
  const regionLabels = [
    ["all", "All"],
    ["japan", "Japan"],
    ["namerica", "North America"],
    ["europe", "Europe"],
    ["ausnz", "Aus & NZ"],
    ["collected", "Collected"]
  ];
  const filterCounts = new Map();
  const filterBtns = regionLabels.map(([key, label]) => {
    const badge = h("span.lop-num", null, "0");
    filterCounts.set(key, badge);
    return h("button.region", {
      type: "button",
      "data-filter": key,
      "aria-pressed": String(key === activeFilter),
      onclick: () => {
        activeFilter = key;
        for (const btn of filterBtns) btn.setAttribute("aria-pressed", String(btn.dataset.filter === key));
        applyFilter();
        line.scrollTo?.({ left: 0, behavior: ctx.calm?.() ? "auto" : "smooth" });
      }
    }, h("span", null, label), badge);
  });

  const searchInput = h("input.sill-search", {
    type: "search",
    placeholder: "Search resorts or countries...",
    "aria-label": "Search shot glasses",
    oninput: (e) => {
      searchText = (e.target.value || "").trim().toLowerCase();
      applyFilter();
    }
  });

  const matchesSearch = (g) => {
    if (!searchText) return true;
    return (g.name + " " + g.where + " " + (g.note || "")).toLowerCase().includes(searchText);
  };

  function applyFilter() {
    let shown = 0;
    const showHome = (activeFilter === "all" || (activeFilter === "collected" && save.gateUnlocked())) && matchesSearch(homeGlass.g);
    homeGlass.li.hidden = !showHome;
    homeGroup.hidden = !showHome;
    if (showHome) shown++;

    for (const grp of groups) {
      let groupShown = 0;
      for (const item of grp.list) {
        const regionOk = activeFilter === "all" || activeFilter === grp.k || (activeFilter === "collected" && save.hasGlass(item.g.id));
        const ok = regionOk && matchesSearch(item.g);
        item.li.hidden = !ok;
        if (ok) { groupShown++; shown++; }
      }
      grp.ul.hidden = groupShown === 0;
    }
    emptyNote.hidden = shown > 0;
    posts();
    ends();
  }

  // ---------- shareable passport copy ----------
  const copyStatus = h("span.sill-copy-note", { "aria-live": "polite" }, "");
  const copyBtn = h("button.lop-btn.lop-btn--quiet.sill-copy-btn", {
    type: "button",
    onclick: async () => {
      const text = buildPassportText(content, save);
      const pickedCount = count();
      try {
        if (globalThis.navigator?.clipboard?.writeText) {
          await globalThis.navigator.clipboard.writeText(text);
        }
        copyStatus.textContent = pickedCount ? "Copied " + pickedCount + " resorts!" : "Copied empty passport note.";
      } catch {
        copyStatus.textContent = text;
      }
      ctx.say?.(copyStatus.textContent);
    }
  }, "Copy My Resort List");

  // ---------- the lodge behind the glass ----------
  const room = h("div.sill-room", { "aria-hidden": "true" }, h("span.sill-fire"));
  const bars = h("div.sill-bars", { "aria-hidden": "true" });
  const posts = () => {
    if (!lodge || !line.querySelectorAll) return;
    bars.replaceChildren(...[...line.querySelectorAll(".stake")].filter((st) => !st.parentElement?.hidden).map((st) => {
      const b = h("span.sill-bar");
      b.style.left = (st.offsetLeft + st.offsetWidth / 2) + "px";
      return b;
    }));
  };
  const pan = () => {
    if (!lodge) return;
    const far = Math.max(1, (line.scrollWidth || 0) - (line.clientWidth || 0));
    const spare = Math.max(0, (room.offsetWidth || 0) - (line.clientWidth || 0));
    const at = ctx.calm?.() ? 0.3 : Math.min(1, Math.max(0, (line.scrollLeft || 0) / far));
    if (room.style) room.style.transform = `translate3d(${(-at * spare).toFixed(1)}px,0,0)`;
    if (bars.style) bars.style.transform = `translate3d(${(-(line.scrollLeft || 0)).toFixed(1)}px,0,0)`;
  };

  let queued = false;
  const ends = () => {
    queued = false;
    back.disabled = (line.scrollLeft || 0) < 8;
    on.disabled = (line.scrollLeft || 0) + (line.clientWidth || 0) > (line.scrollWidth || 0) - 8;
    pan();
  };
  line.addEventListener("scroll", () => {
    if (queued) return;
    queued = true;
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(ends);
    else ends();
  }, { passive: true });
  if (typeof ResizeObserver === "function") {
    const watch = new ResizeObserver(() => { posts(); ends(); });
    watch.observe(line);
    off.push(() => watch.disconnect());
  }

  // ---------- count + visual progress bar ----------
  const tallyBig = h("b.lop-num");
  const progressFill = h("span.sill-progress-fill");
  const progressTrack = h("div.sill-progress", {
    role: "progressbar",
    "aria-label": "Resort shot glass collection progress",
    "aria-valuemin": 0,
    "aria-valuemax": total,
    "aria-valuenow": 0
  }, progressFill);

  const paint = () => {
    const n = count();
    tallyBig.textContent = n + " of " + total;
    progressTrack.setAttribute("aria-valuenow", String(n));
    if (progressFill.style) progressFill.style.width = ((n / Math.max(1, total)) * 100).toFixed(1) + "%";
    for (const x of every) x.paint();
    for (const g of groups) g.count.textContent = tally(g.k);
    filterCounts.get("all").textContent = String(total);
    filterCounts.get("japan").textContent = tally("japan");
    filterCounts.get("namerica").textContent = tally("namerica");
    filterCounts.get("europe").textContent = tally("europe");
    filterCounts.get("ausnz").textContent = tally("ausnz");
    filterCounts.get("collected").textContent = String(n);
  };
  off.push(save.on((d, what) => {
    if (what === "glasses" || what === "stamps" || what === "reset") {
      paint();
      applyFilter();
      if (chosen) tell(chosen);
    }
  }));
  paint();
  rove(homeGlass.b);
  const shelf = h("div.shelf", null, room, bars, bank("bank bank--back", "bank a", 30, 34), line, bank("bank bank--front", "bank b", 34, 22), h("span.shelf-board", { "aria-hidden": "true" }));

  view.el = h("div.sill", null, night(),
    h("header.sill-words", null,
      h("div.sill-top-badges", null, h("span.hub-sync-pill", null, "Synced with the 3D Lodge")),
      firstHeading("h2", "lop-title", T.ask),
      h("div.sill-story", null, T.story.map((s) => h("p", null, s))),
      h("p.sill-invite", null, T.invite)),
    closeButton(() => view.close(), "Close", "close--dark"),
    h("div.sill-count", null,
      h("p", null, tallyBig, h("span", null, " on the sill")),
      progressTrack,
      h("div.sill-passport-bar", null, copyBtn, copyStatus)),
    shelf,
    tag,
    h("div.regions", { role: "group", "aria-label": "Filter shot glasses" },
      back,
      h("div.sill-filter-bar", null, filterBtns, searchInput),
      on));
  tell(chosen || homeGlass.g);
  applyFilter();

  const show = (m) => {
    pics = m; arts.forEach((a) => a.fill());
    if (m.sill) { shelf.classList.add("has-pic"); shelf.style?.setProperty?.("--sill-pic", `url("${ctx.glasses(m.sill)}")`); }
    if (!m.room) return;
    lodge = m;
    const [w, t] = Array.isArray(m.roomSize) && m.roomSize[1] > 0 ? m.roomSize : [2400, 1000];
    room.style?.setProperty?.("--room-pic", `url("${ctx.glasses(m.room)}")`);
    room.style?.setProperty?.("--room-ratio", (w / t).toFixed(4));
    view.el.classList.add("sill--lodge");
    posts(); pan();
  };
  const inFolder = (m, dir) => {
    for (const g of Object.values(m.glasses)) if (g && g.img) g.img = dir + g.img;
    for (const k of ["ghost", "sill", "room"]) if (m[k]) m[k] = dir + m[k];
    return m;
  };
  const flag = ctx.flags?.manifest;
  if (flag !== "none" && ctx.glasses) {
    const cold = () => loadManifest(ctx.glasses(flag === "broken" ? "nothing-here.json" : "manifest.json"));
    (flag ? cold() : loadManifest(ctx.glasses("lodge/manifest.json")).then((m) => (m ? inFolder(m, "lodge/") : cold()))).then((m) => {
      if (m && view.el.isConnected) show(m);
    }).catch(() => {});
  }
  view.destroy = () => off.forEach((f) => f());
  return view;
}
