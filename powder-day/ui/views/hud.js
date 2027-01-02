import { landingName, slideName } from "../../js/names.js";
// 7.4 The chairlift ride and the run. The ticket is now clipped to your jacket: small, solid and easy to read
// over bright snow. Ten times a second it changes text and moves one marker, and nothing else.
import { h, liveText, num, ja, clock } from "../parts/dom.js";
import { symbol, runs } from "../parts/symbols.js";
import { lanyard } from "../parts/things.js";
import { LINES } from "../../js/lines.js";
import { GRAB_LIST, grabsFor, grabLabel } from "../../js/ride-input.js";
import { movesFor, moveFor } from "../../js/moves.js";
import { routeKeys } from "./tour.js";

// what the snow under you is called, by the names course.js gives it
const SNOW = { corduroy: "Corduroy", compacted: "Compacted", ice: "Ice", powder: "Deep Powder" };

export function hudView(ctx, { phase }) {
  const { game, content, save } = ctx, s = game.state, off = [], lift = phase === "lift", park = !lift && s.run === "park";
  const what = lift ? { name: "Chairlift", ja: content.SIGNS_JA.lift, sym: "chair" } : runs(content)[s.run] || runs(content).groomed;

  const big = h("b.lop-num"), a = h("b.lop-num"), b = h("b.lop-num");
  const setBig = liveText(big), setA = liveText(a), setB = liveText(b);
  const mark = h("span.line-mark", null, symbol(lift ? "chair" : "down"));
  const line = h("span.line", { "aria-hidden": "true" }, h("span.line-rail"), h("span.line-run", null, mark));
  const figure = (label, node, unit) => h("span.figure", null, h("span.figure-label", null, label), h("span.figure-value", null, node, h("i", null, unit)));
  const timing = lift ? null : runTiming(game, off, figure, a);

  // The snow you are on, and a second small label while you are riding switch. On a very short screen the ticket has no room for the first one.
  const snow = lift ? null : h("span.pill.pill--surface", { style: "margin-top:.45rem" }), sw = lift ? null : h("span.pill.pill--switch.lop-sign", { hidden: true, style: "position:absolute;right:0;top:0" }, "SWITCH");
  // On the lift you watch the height, on the way down you watch the speed.
  const ticket = h("div.pass", { "aria-hidden": "true" }, lanyard(),
    h("div.pass-paper", null,
      h("span.hole"),
      h("p.pass-run.lop-sign", null, symbol(what.sym), h("span", null, what.name), ja(what.ja)),
      h("p.pass-big", { style: "position:relative" }, big, h("i", null, lift ? "metres" : "km/h"), sw),
      h("p.pass-small", null, lift ? [figure("Speed", b, "km/h")] : [timing, figure("Score", b, park ? "of 100" : "")]),
      snow && h("p", { style: "display:flex;overflow:hidden;max-height:clamp(0px, calc((100vh - 30rem) * 99), 2rem)" }, snow),
      line));

  const pause = h("button.tab.tab--pause", { type: "button", "aria-label": "Pause", onclick: () => game.act("pause", { on: true }) }, symbol("pause"));
  const clipBtn = !lift && h("button.tab.tab--clip", { type: "button", onclick: () => game.act("clip") }, s.hike || s.walk ? "Clip In" : "Unclip");
  const el = h("section", { "aria-label": lift ? "On the chairlift" : "Skiing, " + what.name },
    h("h1.lop-sr", { tabindex: "-1", "data-start": true }, lift ? "On the chairlift" : "Skiing: " + what.name), ticket, pause, clipBtn);

  let lastX = -1, lastSnow = "", lastSw = false;
  // The label waits for the snow to have really changed: a patch you cross in a blink is not worth reading
  let next = "", nextAt = 0;
  const label = () => {
    const now = SNOW[s.surface] ? s.surface : "corduroy";
    if (now !== next) { next = now; nextAt = 0; } else nextAt++;
    if (now !== lastSnow && (nextAt >= 3 || !lastSnow)) { lastSnow = now; snow.textContent = SNOW[now]; snow.dataset.snow = now; pop(snow); }
    if (!!s.sw !== lastSw) { lastSw = !!s.sw; sw.hidden = !lastSw; if (lastSw) pop(sw); else sw.classList.remove("is-up"); }
  };
  const pop = (n) => { n.classList.remove("is-up"); requestAnimationFrame(() => n.classList.add("is-up")); };
  const paint = () => {
    if (lift) { setBig(num(s.alt)); setB(num(s.speed)); }
    else { label(); setBig(num(s.speed)); setA(clock(s.time)); setB(park ? (s.score || 0).toFixed(1) : num(s.score || 0)); }
    const x = Math.round((s.progress || 0) * 1000) / 10;
    if (x !== lastX) { lastX = x; mark.parentNode.style.transform = `translateX(${x}%)`; }
  };
  paint();
  off.push(game.on("hud", paint));
  if (clipBtn) {
    const hikePad = h("div.walk-pad", { hidden: !s.hike, "aria-hidden": "true" }, h("span"));
    el.append(hikePad);
    const paintClip = (on = !(s.hike || s.walk)) => {
      clipBtn.textContent = on ? "Unclip" : "Clip In";
      hikePad.hidden = !!on;
      el.classList.toggle("is-hike", !on);
    };
    paintClip();
    off.push(game.on("clip", paintClip), game.on("hud", () => paintClip(!(s.hike || s.walk))));
    off.push(game.on("run", ({ words }) => { if (words) ctx.say(words); }));
  }

  // ---------- chairlift ----------
  if (lift) {
    liftDeck(ctx, el, off, ticket);
  } else {
    // ---------- run ----------
    const cue = h("p.partner-call", { hidden: true, role: "status" });
    let cueTime = 0;
    off.push(game.on("partner", text => {
      cue.replaceChildren(h("b", null, "Blaize"), text);
      cue.hidden = false;
      cueTime = s.time + 3;
    }), game.on("hud", () => { if (!cue.hidden && s.time > cueTime) cue.hidden = true; }),
    game.on("run", () => { cue.hidden = true; }));
    el.append(cue);
    const note = h("p.shout", { "aria-hidden": "true" });
    let noteTimer = 0, onSteel = "";
    // The live readout shares the landing callout. Only a scored event
    // gets points or a timer, so both disappear cleanly on a short miss.
    off.push(game.on("hud", () => {
      const k = game.skier;
      if (k?.slide && k.slideKind) {
        const name = slideName({ slideKind:k.slideKind, sw:k.railSwitch, dir:k.railDir },
          k.ride, game.S?.kit?.stance === "goofy");
        if (onSteel === name) return;
        clearTimeout(noteTimer);
        onSteel = name;
        note.textContent = name;
        note.classList.add("is-up");
      } else if (onSteel) {
        note.classList.remove("is-up");
        onSteel = "";
      }
    }));
    const shout = (text, more) => { onSteel = ""; note.replaceChildren(text, more ? h("b.lop-num", null, more) : ""); note.classList.add("is-up"); clearTimeout(noteTimer); noteTimer = setTimeout(() => note.classList.remove("is-up"), 1500); };
    off.push(() => clearTimeout(noteTimer), game.on("phase", () => {
      onSteel = "";
      clearTimeout(noteTimer);
      note.classList.remove("is-up");
    }));
    // On the course the judges call what you did and what it was worth. Everywhere else a long air gets its time.
    off.push(game.on("trick", ({ name, pts, fell, kind, half, move, landing }) => {
      if (!name || fell) return;
      const finish = landingName(landing);
      if (finish) name += " \u00b7 " + finish;
      if (pts > 0) shout(name, "+" + (park ? pts.toFixed(1) : num(pts)));
      else if (landing === "save" || park && (move || kind === "butter" && half)) shout(name);      // the judges only mark the sections, but you still did it
    }));
    if (!park) {
      off.push(game.on("near", ({ tight, pts }) => tight ? shout("Tight Line", pts ? "+" + num(pts) : "") : shout("Close one")));
      off.push(game.on("slash", () => shout("Slash")));
      off.push(game.on("bank", ({ sum, mult }) => shout("Banked, times " + times(mult), "+" + num(sum))));
      off.push(game.on("lost", ({ lost }) => { lostNow = lost; }));
    }
    let lostNow = 0;
    off.push(game.on("bump", ({ kind }) => { shout({ tree: "That was a tree.", rock: "That was a rock.", cliff: "That was a rock.", fence: "That was the fence.", edge: "Caught an edge.", fall: "Up you get." }[kind] || "Up you get.", lostNow ? "lost " + num(lostNow) : ""); lostNow = 0; }));
    const again = h("button.tab.tab--again", { type: "button", "aria-label": "Restart Run", onclick: () => game.act("again") }, symbol("again"));
    const tour = h("button.tab.tab--tour", {
      type: "button", "aria-haspopup": "dialog", "aria-keyshortcuts": "?", title: "How to Play (?)",
      onclick: () => ctx.open("tour", { hud: el, onClosed: reason => {
        if (reason !== "phase" && reason !== "pause") tour.focus({ preventScroll: true });
      } })
    }, "How to Play");
    el.append(tour, rideTools(ctx, off, ticket), note, tally(ctx, off, park, ticket.querySelector(".pass-paper")), news(ctx, off), again, pads(ctx, off), ...freezing(ctx, off, el), coach(ctx, off, park));
  }

  return {
    el, leaves: 200,
    phase() { paint(); },      // the same run again: the same ticket, back at nought
    hello: lift ? "On the chairlift." + (s.canSkip ? " You can skip the ride." : "") : "Skiing. " + what.name + ".",
    focus: () => el.querySelector("[data-start]").focus({ preventScroll: true }),
    destroy: () => { off.forEach((f) => f()); }
  };
}

// In the park, lend the clock's space to the jump. The score stays visible at touchdown.
function runTiming(game, off, figure, clockValue) {
  const s = game.state, k = game.skier, time = figure("Time", clockValue, "");
  const air = h("b.lop-num"), peak = h("b.lop-num"), setAir = liveText(air), setPeak = liveText(peak);
  const flight = h("span.pass-flight", { hidden: true }, figure("Airtime", air, "s"), figure("Peak", peak, "m"));
  let holdUntil = 0;
  const tenths = value => (Math.round(value * 10) / 10).toFixed(1);
  const show = seconds => {
    setAir(tenths(seconds));
    setPeak(tenths(k.peak));
    if (flight.hidden) { flight.hidden = false; time.hidden = true; }
  };
  const reset = () => {
    holdUntil = 0;
    if (!flight.hidden) { flight.hidden = true; time.hidden = false; }
  };
  const paint = () => {
    if (s.run !== "park" || s.hike) return reset();
    if (k?.air && k.airT > 0.35) show(k.airT); // Same cutoff as the skier's jump event.
    else if (s.time >= holdUntil) reset();
  };
  off.push(game.on("hud", paint), game.on("jump", ({ air }) => {
    if (s.run !== "park" || !k) return;
    show(air);
    holdUntil = s.time + 1.6;
  }), game.on("phase", reset), game.on("run", reset), game.on("clip", reset));
  paint();
  return [time, flight];
}

function rideTools(ctx, off, ticket) {
  const { game } = ctx, s = game.state;
  const button = (text, title, action) => h("button", { type: "button", title, onclick: action }, text);
  const hide = button("Ticket", "Show or hide ticket (H)", () => game.act("ticket"));
  hide.classList.add("ride-ticket");
  const more = button("Ride", "Ride options", () => {
    const open = tools.classList.toggle("expanded");
    more.setAttribute("aria-expanded", String(open));
  });
  more.setAttribute("aria-expanded", "false");
  const guide = [{ id: "", name: "Free" }, ...LINES].map(({ id, name, color }, i) => {
    const b = button(name, (id ? "Follow " + name : "Free ride") + " (" + i + ")", () => game.act("guide", { line: id }));
    b.setAttribute("aria-keyshortcuts", String(i));
    if (color) b.style.borderBottomColor = color;
    return b;
  });
  const routes = h("div.ride-lines", { role: "group", "aria-label": "Line guide. Steer to release" }, guide);
  const current = h("strong", { "aria-live": "polite" });
  const label = h("span", null, "Wheel · Hold right to grab");
  const open = (on) => {
    menu.hidden = !on;
    picker.setAttribute("aria-expanded", String(on));
  };
  const picker = h("button.grab-picker", { type: "button", title: "Choose a grab", "aria-expanded": "false",
    onclick: () => open(menu.hidden) }, current, label);
  const options = GRAB_LIST.map((_, index) => button("", "Select grab", () => {
    game.act("selectGrab", { index });
    open(false);
  }));
  const menu = h("div.grab-list", { role: "group", "aria-label": "Grab choices", hidden: true }, options);
  const grab = h("div.ride-grab", { role: "group", "aria-label": "Select a grab" },
    button("‹", "Previous grab (Z)", () => game.act("cycle", { dir: -1 })),
    picker,
    button("›", "Next grab (X)", () => game.act("cycle", { dir: 1 })), menu);
  const outside = e => { if (!menu.hidden && !grab.contains(e.target)) open(false); };
  addEventListener("pointerdown", outside);
  off.push(() => removeEventListener("pointerdown", outside), game.on("letgo", () => open(false)));
  const tools = h("div.ride-tools", null, h("div.ride-toggles", null, hide, more), routes, grab, moveTools(ctx, off));
  const paint = () => {
    ticket.hidden = s.ticket === false;
    hide.setAttribute("aria-pressed", String(!ticket.hidden));
    const ride = game.S?.kit?.ride || ctx.save?.data?.rider?.ride;
    current.textContent = grabLabel(s.grabIndex, ride);
    options.forEach((b, i) => {
      b.hidden = i >= grabsFor(ride).length;
      b.textContent = grabLabel(i, ride);
      b.setAttribute("aria-pressed", String(i === (s.grabIndex || 0)));
    });
    routes.hidden = s.run !== "park";
    guide.forEach((b, i) => b.setAttribute("aria-pressed", String(i ? s.line === LINES[i - 1].id : !s.line)));
  };
  paint();
  off.push(game.on("controls", paint), game.on("run", paint), game.on("phase", paint));
  return tools;
}

// Keep the tray live so a rider can change moves on approach.
function moveTools(ctx, off) {
  const { game } = ctx, s = game.state;
  const kit = () => game.S?.kit || ctx.save?.data?.rider || {};
  const name = h("strong"), state = h("span"), verb = h("strong");
  const picker = h("button.move-picker", {
    type: "button", "aria-expanded": "false", "aria-keyshortcuts": "K", onclick: () => toggleTray()
  }, state, name);
  const prev = h("button.move-cycle", { type: "button", "aria-label": "Previous special", onclick: () => game.act("cycleMove", { dir: -1 }) }, "‹");
  const nextBtn = h("button.move-cycle", { type: "button", "aria-label": "Next special", onclick: () => game.act("cycleMove", { dir: 1 }) }, "›");
  const action = h("button.move-action", {
    type: "button", "aria-keyshortcuts": "T", onclick: () => game.act("special")
  }, verb, h("kbd", null, "T"));
  const status = h("span.lop-sr", { role: "status", "aria-atomic": "true" });
  const tray = h("div.move-tray", { hidden: true, role: "listbox", "aria-label": "Special moves" });
  const controls = h("div.ride-tricks", { role: "group", "aria-label": "Freestyle tricks" }, prev, picker, nextBtn, action, status, tray);

  const shortcut = e => {
    if (!/^[kK\[\]]$/.test(e.key) || e.repeat || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    if (s.phase !== "run" || s.hike || s.frozen || s.paused || document.querySelector("dialog[open]")) return;
    if (e.isComposing || e.target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return;
    if (!picker.isConnected || picker.closest("[hidden],[inert],.is-out") || picker.checkVisibility?.({ visibilityProperty: true }) === false) return;
    e.preventDefault();
    if (e.key === "[") game.act("cycleMove", { dir: -1 });
    else if (e.key === "]") game.act("cycleMove", { dir: 1 });
    else toggleTray();
  };
  addEventListener("keydown", shortcut);
  off.push(() => removeEventListener("keydown", shortcut));

  function fillTray() {
    const { ride, poles } = kit();
    const selected = moveFor(ride, s.specialId, poles);
    tray.replaceChildren(...movesFor(ride, poles).map(move => h("button.move-option", {
      type: "button", "data-move": move.id, "aria-pressed": move.id === selected.id, role: "option",
      onclick: () => { game.act("selectMove", { id: move.id }); tray.hidden = true; picker.setAttribute("aria-expanded", "false"); paint(); }
    }, h("strong", null, move.label))));
  }
  function toggleTray() {
    tray.hidden = !tray.hidden;
    picker.setAttribute("aria-expanded", String(!tray.hidden));
    if (!tray.hidden) fillTray();
  }

  let last = "";
  function paint() {
    const { ride, poles } = kit();
    const onRail = !!game.skier?.slide, airborne = !!game.skier?.air;
    const key = [ride, poles, s.specialId, s.armed, s.move, airborne, onRail, tray.hidden].join("/");
    if (key === last) return;
    last = key;
    const selected = moveFor(ride, s.specialId, poles);
    const current = moveFor(ride, s.move || s.armed || selected.id, poles);
    const stage = s.move ? "Active" : s.armed ? "Armed" : "Tricks";
    const cancel = !!(s.move || s.armed);
    const next = cancel ? "Cancel" : onRail ? "Exit" : airborne ? "Use" : "Arm";
    state.textContent = stage;
    name.textContent = current.label;
    picker.title = "Special moves (K) · " + current.hint;
    picker.setAttribute("aria-label", "Special moves. " + stage + ". " + current.label);
    verb.textContent = next;
    action.disabled = false;
    action.setAttribute("aria-label", onRail && !cancel ? "Exit rail" : next + " " + current.label);
    action.title = next + " (T) · " + current.hint;
    controls.dataset.stage = stage;
    if (!tray.hidden) fillTray();
    const message = stage + ". " + current.label;
    if (status.textContent !== message) status.textContent = message;
  }
  paint();
  off.push(game.on("hud", paint), game.on("controls", paint), game.on("phase", () => { tray.hidden = true; }),
    game.on("freeze", () => { tray.hidden = true; }), game.on("pause", () => { tray.hidden = true; }), game.on("clip", () => { tray.hidden = true; }));
  return [controls];
}

function liftDeck(ctx, el, off, ticket) {
  const { game } = ctx, s = game.state, gate = s.gate;
  const info = {
    locked: "Officially locked until you complete Love of Powder Basic Avalanche Training.",
    open: s.testMode ? "Test run · training progress unchanged" : "Gate open · 5/5 stamps earned",
    closed: "Gate closed. Come back next ride."
  }[gate];
  const routes = [
    [3, "groomed", "Groomed Run", "Carve wide turns on the corduroy or slip through a gap in the birches.", "Groomed"],
    [7.5, "park", "Terrain Park", "Take the centre jumps, ride Blue or Red rails, or drop into the Pipe.", "Terrain Park"],
    [12, "gate", "Gated Off-Piste",  "Drop from the ridge into powder, rock bands and birch glades. ", gate === "locked" ? "Avalanche Training" : "Off-Piste Gate"]
  ];
  let mode = ctx.flags.dismiss ? "hidden" : "preview", swipe = null;
  const cards = routes.map(([, run, title, copy, action]) =>
    h("button.lift-card", { type: "button", "data-run": run, hidden: true, disabled: run === "gate" && gate === "closed",
      onclick: () => game.act("liftChoose", { run }) },
      h("span.lift-title.lop-sign", null, symbol(run), h("span.preview-title", null, title), h("span.menu-title", null, action), symbol("skip")),
      h("span.lift-copy", null, copy, run === "gate" && h("strong", null, info)),
      run === "gate" && h("span.menu-status", null, gate === "locked" ? "Off-Piste Gate locked" : info)));
  const deck = h("div.lift-deck", { "aria-label": "Choose a run", role: "group" }, cards);
  const hint = h("p.lift-hint", null, "Drag to look around");
  const centre = h("button.tab.recentre", { type: "button", "aria-label": "Recentre View", title: "Recentre View", onclick: () => game.act("recentre") }, symbol("again"), h("span", null, "Recentre View"));
  const skip = h("button.tab.skip", { type: "button", onclick: () => game.act("skip") }, "Skip to Summit", symbol("skip"));
  const menu = h("button.tab.run-menu", { type: "button", onclick: () => { mode = "menu"; paint(); cards[0].focus(); } }, "Run Menu");
  const dismiss = () => { mode = "hidden"; paint(); menu.focus({ preventScroll: true }); };
  const handle = h("button.lift-handle", { type: "button", onclick: dismiss }, "Admire the View");
  handle.addEventListener("pointerdown", e => {
    if (!e.isPrimary || e.button !== 0) return;
    handle.setPointerCapture(e.pointerId);
    swipe = { id: e.pointerId, x: e.clientX, y: e.clientY };
  });
  handle.addEventListener("pointermove", e => {
    if (swipe?.id === e.pointerId && (Math.abs(e.clientX - swipe.x) > 38 || e.clientY - swipe.y > 28)) {
      swipe = null; dismiss();
    }
  });
  handle.addEventListener("lostpointercapture", () => { swipe = null; });
  const dock = h("div.lift-dock", null, deck, handle);
  el.append(hint, dock, h("div.lift-foot", null, menu, centre, skip));
  function paint() {
    if (s.phase !== "lift") return;
    if (mode === "preview" && s.time >= 15.5) mode = "menu";
    const hidden = mode === "hidden", compact = mode === "menu";
    el.dataset.deck = mode;
    dock.inert = hidden;
    ticket.hidden = hidden;
    menu.hidden = compact;
    handle.hidden = !compact;
    hint.hidden = mode !== "preview" || s.time >= 7.5;
    cards.forEach((card, i) => {
      if (card.hidden && !hidden && (compact || s.time >= routes[i][0])) {
        card.hidden = false;
        game.audio?.event("card_whoosh");
      }
    });
  }
  paint();
  off.push(game.on("talk", ({ text }) => { if (text && mode === "preview") { hint.textContent = text; ctx.say(text); } }));
  off.push(game.on("hud", paint));
}

const times = (m) => (Math.round(m * 10) / 10).toString();

// The string of tricks you are putting together: what is in it, how much it multiplies by, and how long is left to add to it.
// Your flow meter sits below the combo.
function tally(ctx, off, park, ticket) {
  const { game } = ctx, s = game.state;
  const pot = h("b.lop-num"), mult = h("b.lop-num.combo-mult"), left = h("span.combo-left"), flow = h("span.flow-fill"), word = h("span.flow-word.lop-sign", null, "Flow");
  const combo = h("div.combo", { "aria-hidden": "true" }, h("span.combo-sum", null, pot, mult), h("span.combo-bar", null, left));
  const el = h("div.tally", { "aria-hidden": "true" }, h("div.flow", null, word, h("span.flow-bar", null, flow)));
  let up = false, hot = false, lastPot = -1, lastMult = -1;
  const paint = () => {
    const c = s.combo, on = !park && c.pot > 0;
    if (on !== up) { up = on; combo.classList.toggle("is-up", on); }
    if (on) {
      if (c.pot !== lastPot) { lastPot = c.pot; pot.textContent = num(c.pot); }
      if (c.mult !== lastMult) { lastMult = c.mult; mult.textContent = "x " + times(Math.max(1, c.mult)); }
      left.style.transform = `scaleX(${c.left.toFixed(3)})`;
    }
    flow.style.transform = `scaleX(${s.flow.toFixed(3)})`;
    if (s.hot !== hot) { hot = s.hot; el.classList.toggle("is-hot", hot); word.textContent = hot ? "Full flow, points x 2" : "Flow"; }
  };
  paint();
  off.push(game.on("hud", paint));
  ticket.append(el);
  return combo;
}

// Goals done and split times, one at a time, under the pause button.
function news(ctx, off) {
  const { game } = ctx, el = h("p.news", { "aria-hidden": "true" }), queue = [];
  let t = 0, busy = false;
  const next = () => { const n = queue.shift(); if (!n) { busy = false; return; } busy = true; el.className = "news is-up " + (n.cls || ""); el.replaceChildren(...n.what); t = setTimeout(() => { el.classList.remove("is-up"); t = setTimeout(next, 260); }, n.ms); };
  const tell = (n) => { queue.push(n); if (!busy) next(); };
  off.push(() => clearTimeout(t));
  off.push(game.on("goal", ({ words }) => { tell({ what: [symbol("tick"), h("span", null, h("b.lop-sign", null, "Goal done"), words)], cls: "news--goal", ms: 3200 }); ctx.say("Goal done. " + words + "."); }));
  off.push(game.on("split", ({ diff }) => tell({ what: [h("span", null, h("b.lop-num", null, (diff > 0 ? "+" : diff < 0 ? "−" : "") + Math.abs(diff).toFixed(1) + " s"), diff <= 0 ? "ahead of your best" : "behind your best")], cls: diff <= 0 ? "news--ahead" : "", ms: 1900 })));
  return el;
}

// Big thumb pads. Left thumb steers. Right thumb jumps and grabs, holds a tuck, or brakes, and two half pads above the brake press the nose and the tail. Shown on touch screens only.
function pads(ctx, off) {
  const { game } = ctx;
  const steer = () => game.act("steer", { x: (down.has("right") ? 1 : 0) - (down.has("left") ? 1 : 0) });
  const send = (id) => {
    if (id === "brake" || id === "tuck") game.act(id, { on: down.has(id) });
    else if (id === "nose" || id === "tail") game.act("butter", { dir: (down.has("nose") ? 1 : 0) - (down.has("tail") ? 1 : 0) });
    else if (id === "pop") game.act("grab", { on: down.has("pop") });      // held on the snow it is a crouch, let go it is a jump, held in the air it is a grab
    else steer();
  };
  const { down, pad, letGo } = holders(send);
  off.push(letGo);
  off.push(game.on("pause", ({ paused }) => paused && letGo()));
  off.push(game.on("freeze", letGo));
  off.push(game.on("letgo", letGo));      // the engine has let go of everything: after a fall, a pause, or when the window goes away
  // the two halves share the one free square of the grid, and reach a little above it so each is big enough for a thumb
  const half = (b) => { b.style.cssText = "height:auto;min-height:0"; b.querySelector(".pad-word").style.marginTop = "0"; return b; };
  const press = h("div", { style: "grid-column:1;grid-row:1;margin-top:-1rem;display:grid;grid-template-rows:1fr 1fr;gap:.3rem" },
    half(pad("nose", "Nose butter: hold", null, "Nose")), half(pad("tail", "Tail butter: hold", null, "Tail")));
  return h("div.pads", null, h("div.pads-steer", null, pad("left", "Steer left", "left"), pad("right", "Steer right", "right")),
    h("div.pads-do", null, press, pad("tuck", "Tuck", "tuck", "Tuck"), pad("brake", "Brake", "plough", "Brake"), pad("pop", "Jump: hold, then let go", "pop", "Jump")));
}

// Pads you hold down. send hears the name of each one as it goes down and as it comes up; down has the ones being held.
function holders(send) {
  const down = new Set(), all = [];
  const pad = (id, name, sym, word) => {
    const press = (e) => { e.preventDefault(); if (down.has(id)) return; down.add(id); b.classList.add("is-down"); try { b.setPointerCapture(e.pointerId); } catch (err) { /* old browser */ } send(id); };
    const lift = () => { if (!down.delete(id)) return; b.classList.remove("is-down"); send(id); };
    const b = h("button.pad", { type: "button", class: "pad--" + id, "aria-label": name, onpointerdown: press, onpointerup: lift, onpointercancel: lift, onlostpointercapture: lift,
      // a key the engine has already taken (Space, in a live run) is not for this pad
      onkeydown: (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat && !e.defaultPrevented) { e.preventDefault(); down.add(id); b.classList.add("is-down"); send(id); } },
      onkeyup: (e) => { if (e.key === " " || e.key === "Enter") lift(); }, onblur: lift,
      oncontextmenu: (e) => e.preventDefault() }, sym ? symbol(sym) : null, word ? h("span.pad-word.lop-sign", null, word) : null);
    all.push(b);
    return b;
  };
  const letGo = () => { const held = [...down]; down.clear(); for (const b of all) b.classList.remove("is-down"); held.forEach(send); };
  return { down, pad, letGo };
}

const cap = (t, cls = "") => h("kbd.cap", { class: cls }, t);

// Freeze the turn: the button for it, and what is on the screen while the run stands still and you fly round it.
function freezing(ctx, off, el) {
  const { game } = ctx;
  const start = h("button.tab.tab--freeze", { type: "button", "aria-label": "Freeze the moment", title: "Freeze (F or middle click)", onclick: () => game.act("freeze", { on: true }) }, symbol("camera"), h("span", null, "Freeze"));

  const go = h("button.lop-btn", { type: "button", onclick: () => game.act("freeze", { on: false }) }, symbol("play"), "Carry on");
  const word = h("span", null, "Save picture");
  let wordTimer = 0;
  const tell = (text) => { word.textContent = text; ctx.say(text); clearTimeout(wordTimer); wordTimer = setTimeout(() => { word.textContent = "Save picture"; }, 2000); };
  off.push(() => clearTimeout(wordTimer));
  const keep = ctx.picture && h("button.lop-btn.lop-btn--dark", { type: "button", onclick: async () => tell(await savePicture(ctx, "powder-day-" + game.state.run + ".jpg")) }, symbol("camera"), word);

  const send = () => game.act("fly", { x: (down.has("fly-right") ? 1 : 0) - (down.has("fly-left") ? 1 : 0), y: (down.has("fly-up") ? 1 : 0) - (down.has("fly-down") ? 1 : 0), z: (down.has("fly-in") ? 1 : 0) - (down.has("fly-out") ? 1 : 0) });
  const { down, pad, letGo } = holders(send);
  const fly = h("div.pads.pads--fly", null, h("div.pads-steer", null, pad("fly-left", "Fly left", "left"), pad("fly-right", "Fly right", "right")),
    h("div.pads-do", null, pad("fly-up", "Fly up", "up", "Up"), pad("fly-in", "Fly in", "near", "In"), pad("fly-down", "Fly down", "down", "Down"), pad("fly-out", "Fly out", "away", "Out")));

  const keys = h("div.hint.hint--fly", { role: "note" },
    h("p.hint-row.hint-keys", null, h("span.caps", null, cap("W"), cap("A"), cap("S"), cap("D")), h("b", null, "Fly")),
    h("p.hint-row.hint-keys", null, h("span.caps", null, cap("E"), cap("Q")), h("b", null, "Up, down")),
    h("p.hint-row.hint-keys", null, h("span.caps", null, cap("Shift", "cap--wide")), h("b", null, "Faster")),
    h("p.hint-row.hint-keys", null, h("span.caps", null, cap("Drag", "cap--wide")), h("b", null, "Look round")),
    h("p.hint-row.hint-keys", null, h("span.caps", null, cap("H")), h("b", null, "Hide all this")),
    h("p.hint-row.hint-touch", null, h("b", null, "Drag to look round. Use the pads to fly.")));
  // the hint goes once you are flying
  let hintTimer = 0;
  const used = (e) => { if (!game.state.frozen || hintTimer || (e.type === "keydown" ? !/^(Arrow\w+|[wasdqe])$/i.test(e.key) : !(e.target.closest && e.target.closest(".pad, canvas")))) return; hintTimer = setTimeout(() => keys.classList.add("is-gone"), 2500); };
  addEventListener("keydown", used); addEventListener("pointerdown", used);
  off.push(() => { clearTimeout(hintTimer); removeEventListener("keydown", used); removeEventListener("pointerdown", used); });

  // Just the picture: H or Hide takes everything off the screen, for a wallpaper. H again, or one tap, brings it back. You can still fly and look round meanwhile.
  const hide = h("button.lop-btn.lop-btn--dark", { type: "button", "aria-label": "Hide everything but the picture", onclick: () => game.act("clean", { on: true }) }, "Hide");
  const bar = h("div.frozen", { hidden: true }, h("div.frozen-do", { style: "flex-wrap:wrap;justify-content:flex-end;max-width:calc(100% - 2 * var(--edge))" }, keep, go, hide), keys, fly);
  off.push(letGo);
  let bare = false, tap = null;
  const strip = (on) => {
    if (on === bare) return;
    bare = on;
    for (const n of [el, ctx.root.querySelector(".tab--menu")]) if (n) n.style.visibility = on ? "hidden" : "";
  };
  off.push(() => strip(false));
  off.push(game.on("clean", ({ clean }) => {
    letGo(); strip(clean);
    if (!clean && game.state.frozen) hide.focus({ preventScroll: true });
    ctx.say(clean ? "Only the picture. Press H, or tap, to bring the controls back." : "The controls are back.");
  }));
  const tapDown = (e) => { tap = bare ? { x: e.clientX, y: e.clientY, at: performance.now() } : null; };
  const tapUp = (e) => { if (bare && tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 9 && performance.now() - tap.at < 350) game.act("clean", { on: false }); tap = null; };
  addEventListener("pointerdown", tapDown); addEventListener("pointerup", tapUp);
  off.push(() => { removeEventListener("pointerdown", tapDown); removeEventListener("pointerup", tapUp); });
  off.push(game.on("freeze", ({ frozen }) => {
    letGo(); strip(false);
    clearTimeout(hintTimer); hintTimer = 0; keys.classList.remove("is-gone");
    bar.hidden = !frozen;
    el.classList.toggle("is-frozen", frozen);
    (frozen ? go : el.querySelector("[data-start]")).focus({ preventScroll: true });
    ctx.say(frozen ? "Frozen. Fly the camera round your rider. Escape carries on." : "Carrying on.");
  }));
  return [start, bar];
}

// On a phone the picture goes to its own share sheet, where Photos is one of the choices. Anywhere else it is downloaded.
async function savePicture(ctx, name) {
  const blob = await ctx.picture();
  if (!blob) return "That did not work";
  if (ctx.root.dataset.touch === "yes" && navigator.canShare) {
    const files = [new File([blob], name, { type: blob.type })];
    if (navigator.canShare({ files })) {
      try { await navigator.share({ files }); return "Shared"; }
      catch (e) { if (e.name === "AbortError") return "Not saved"; }      // anything else: hand it over as a download
    }
  }
  const url = URL.createObjectURL(blob);
  h("a", { href: url, download: name }).click();
  setTimeout(() => URL.revokeObjectURL(url), 20000);
  return "Saved";
}

// Teaches one thing at a time, when it is about to be useful: steering at the top, jumping before the first jump, tricks in the first real air.
// Each lesson is shown until you have done it once, and never again.
function coach(ctx, off, park) {
  const { game, save } = ctx, s = game.state, el = h("div.hint.is-gone", { role: "note" });
  const keyed = (list, word) => h("p.hint-row.hint-keys", null, h("span.caps", null, list.map((k) => cap(...(Array.isArray(k) ? k : [k])))), h("b", null, word));
  const touch = (a, b) => h("p.hint-row.hint-touch", null, h("b", null, a), h("span", null, b));
  const L = {
    steer: () => [keyed([symbol("left"), symbol("right")], "Steer"), keyed([symbol("up")], "Tuck for speed"), keyed([symbol("down")], "Brake"), keyed(["R"], "Start again"), touch("Drag to steer, or use the pads.", "Tuck for speed, Brake to slow down.")],
    jump: () => [keyed([["Space", "cap--wide"]], "Hold to crouch, let go at the lip to jump"), touch("Hold Jump, let go at the lip.", "A longer hold goes higher.")],
    trick: () => [h("p.hint-row", null, h("b", null, "In the air")), keyed([symbol("left"), symbol("right")], "Spin"), keyed([symbol("up"), symbol("down")], "Flip"), keyed(["G"], "Grab"), h("span.hint-keys", null, "Click to pop · Middle click to freeze"), touch("Steer to spin. Tuck or Brake to flip.", "Hold Jump to grab. Let go before you land.")],
    butter: () => [keyed(["Q", "E"], "Butter"), keyed([["Space", "cap--wide"]], "Nollie / Pop"), h("p.hint-row.hint-keys", null, h("span", null, "Q is the nose, E is the tail. Steer to spin it.")), touch("Hold Nose or Tail to butter, and steer to spin it.", "Jump off the nose for a nollie.")],
    park: () => [h("p.hint-row", null, h("b", null, "Choose a line"), h("span.hint-touch", null, "Tap Ride")), h("p.hint-row", null, routeKeys), h("p.hint-row", null, "Steer to ride free.")]
  };
  let now = "", t = 0;
  const show = (id, secs) => { if (now || save.saw(id)) return; now = id; el.replaceChildren(...L[id]()); el.classList.toggle("hint--park", id === "park"); el.classList.remove("is-gone"); t = setTimeout(() => done(id), secs * 1000); };
  const done = (id) => { if (now !== id) return; clearTimeout(t); save.see(id); el.classList.add("is-gone"); t = setTimeout(() => { now = ""; }, 400); };
  const soon = (id, ms) => { if (now === id) { clearTimeout(t); t = setTimeout(() => done(id), ms); } };
  if (park) show("park", 6); else show("steer", 8);
  const keys = (e) => { if (/^(Arrow(Left|Right)|[adAD])$/.test(e.key)) soon("steer", 1400); if (/^[qe]$/i.test(e.key)) soon("butter", 3200); };
  const touched = (e) => { if (e.target.closest && e.target.closest(".pad, canvas")) soon("steer", 1600); };
  addEventListener("keydown", keys); addEventListener("pointerdown", touched);
  off.push(() => { clearTimeout(t); removeEventListener("keydown", keys); removeEventListener("pointerdown", touched); });
  off.push(game.on("hud", () => { if (s.time > 7) show("jump", 9); if (s.air && save.saw("jump")) show("trick", 8); if (!s.air && s.time > 18 && save.saw("steer") && save.saw("jump")) show("butter", 9); }));
  off.push(game.on("jump", ({ air }) => { if (air > 0.7) soon("jump", 200); }));
  off.push(game.on("trick", ({ kind, half, flip, grab, fell }) => { if (!fell && kind === "butter") soon("butter", 300); else if (!fell && (half || flip || grab)) soon("trick", 300); }));
  return el;
}
