// 7.4 The chairlift ride and the run. The ticket is now clipped to your jacket: small, solid and easy to read
// over bright snow. Ten times a second it changes text and moves one marker, and nothing else.
import { h, liveText, num, ja, clock } from "../parts/dom.js";
import { symbol, runs } from "../parts/symbols.js";
import { lanyard } from "../parts/things.js";
import { WORD } from "../../js/hits.js";

export function hudView(ctx, { phase }) {
  const { game, content, save } = ctx, s = game.state, off = [], lift = phase === "lift", park = !lift && s.run === "park";
  const what = lift ? { name: "Chairlift", ja: content.SIGNS_JA.lift, sym: "chair" } : runs(content)[s.run] || runs(content).groomed;

  const big = h("b.lop-num"), a = h("b.lop-num"), b = h("b.lop-num");
  const setBig = liveText(big), setA = liveText(a), setB = liveText(b);
  const mark = h("span.line-mark", null, symbol(lift ? "chair" : "down"));
  const line = h("span.line", { "aria-hidden": "true" }, h("span.line-rail"), h("span.line-run", null, mark));
  const figure = (label, node, unit) => h("span.figure", null, h("span.figure-label", null, label), h("span.figure-value", null, node, h("i", null, unit)));

  // On the lift you watch the height, on the way down you watch the speed.
  const ticket = h("div.pass", { "aria-hidden": "true" }, lanyard(),
    h("div.pass-paper", null,
      h("span.hole"),
      h("p.pass-run.lop-sign", null, symbol(what.sym), h("span", null, what.name), ja(what.ja)),
      h("p.pass-big", null, big, h("i", null, lift ? "metres" : "km/h")),
      h("p.pass-small", null, lift ? [figure("Speed", b, "km/h")] : [figure("Time", a, ""), figure("Score", b, park ? "of 100" : "")]),
      line));

  const pause = h("button.tab.tab--pause", { type: "button", "aria-label": "Pause", onclick: () => game.act("pause", { on: true }) }, symbol("pause"));
  const clipBtn = !lift && h("button.tab.tab--clip", { type: "button", onclick: () => game.act("clip") }, s.hike || s.walk ? "Clip In" : "Unclip");
  const el = h("section", { "aria-label": lift ? "On the chairlift" : "Skiing, " + what.name },
    h("h1.lop-sr", { tabindex: "-1", "data-start": true }, lift ? "On the chairlift" : "Skiing: " + what.name), ticket, pause, clipBtn);

  let lastX = -1;
  const paint = () => {
    if (lift) { setBig(num(s.alt)); setB(num(s.speed)); }
    else { setBig(num(s.speed)); setA(clock(s.time)); setB(park ? (s.score || 0).toFixed(1) : num(s.score || 0)); }
    const x = Math.round((s.progress || 0) * 1000) / 10;
    if (x !== lastX) { lastX = x; mark.parentNode.style.transform = `translateX(${x}%)`; }
  };
  paint();
  off.push(game.on("hud", paint));
  if (clipBtn) {
    const hikePad = h("div.walk-pad", { hidden: !s.hike, "aria-hidden": "true" }, h("span"));
    el.append(hikePad);
    off.push(game.on("clip", on => {
      clipBtn.textContent = on ? "Unclip" : "Clip In";
      hikePad.hidden = !!on;
      el.classList.toggle("is-hike", !on);
    }));
    off.push(game.on("run", ({ words }) => { if (words) ctx.say(words); }));
  }

  // ---------- chairlift ----------
  if (lift) {
    liftDeck(ctx, el, off, ticket);
  } else {
    // ---------- run ----------
    const note = h("p.shout", { "aria-hidden": "true" });
    let noteTimer = 0;
    const shout = (text, more) => { note.replaceChildren(text, more ? h("b.lop-num", null, more) : ""); note.classList.add("is-up"); clearTimeout(noteTimer); noteTimer = setTimeout(() => note.classList.remove("is-up"), 1500); };
    off.push(() => clearTimeout(noteTimer));
    // On the course the judges call what you did and what it was worth. Everywhere else a long air gets its time.
    off.push(game.on("trick", ({ name, pts, fell }) => { if (name && !fell && pts > 0) shout(name, "+" + (park ? pts.toFixed(1) : num(pts))); }));
    if (!park) {
      off.push(game.on("near", () => shout("Close one")));
      off.push(game.on("flags", ({ row }) => { if (row > 1) shout(row + " flags in a row"); }));
      off.push(game.on("letter", ({ letter, got }) => { shout(got === 63 ? "All six letters" : "Letter " + letter); }));
      off.push(game.on("slash", () => shout("Slash")));
      off.push(game.on("bank", ({ sum, mult }) => shout("Banked, times " + times(mult), "+" + num(sum))));
      off.push(game.on("lost", ({ lost }) => { lostNow = lost; }));
    }
    let lostNow = 0;
    off.push(game.on("bump", ({ kind }) => { shout({ tree: "That was a tree.", fence: "That was the fence.", fall: "Up you get." }[kind] || "Up you get.", lostNow ? "lost " + num(lostNow) : ""); lostNow = 0; }));
    const again = h("button.tab.tab--again", { type: "button", "aria-label": "Start this run again", onclick: () => game.act("again") }, symbol("again"));
    el.append(note, tally(ctx, off, park, ticket.querySelector(".pass-paper")), news(ctx, off), again, pads(ctx, off), ...freezing(ctx, off, el), coach(ctx, off, park));
  }

  return {
    el, leaves: 200,
    phase() { paint(); },      // the same run again: the same ticket, back at nought
    hello: lift ? "On the chairlift." + (s.canSkip ? " You can skip the ride." : "") : "Skiing. " + what.name + ".",
    focus: () => el.querySelector("[data-start]").focus({ preventScroll: true }),
    destroy: () => { off.forEach((f) => f()); }
  };
}

function liftDeck(ctx, el, off, ticket) {
  const { game } = ctx, s = game.state, gate = s.gate;
  const info = {
    locked: "Officially locked until you complete Love of Powder Basic Avalanche Training.",
    open: "Gate open - 5/5 stamps earned",
    closed: "Gate closed. Come back next ride."
  }[gate];
  const routes = [
    [3, "groomed", "Groomed Run", "Sweeping alpine curves around the mountain shoulder, rollers, banked turns, and side hits for skis or snowboard.", "Groomed"],
    [7.5, "park", "Terrain Park", "Slopestyle jumps, rails, boxes, and a natural half-pipe woven into the slope, with unlockable tricks.", "Terrain Park"],
    [12, "gate", "Gated Off-Piste", "Deep Hokkaido birch powder and natural lines. ", gate === "locked" ? "Avalanche Training" : "Off-Piste Gate"]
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
// Under it, your flow, and the letters you have found.
function tally(ctx, off, park, ticket) {
  const { game } = ctx, s = game.state;
  const pot = h("b.lop-num"), mult = h("b.lop-num.combo-mult"), left = h("span.combo-left"), flow = h("span.flow-fill"), word = h("span.flow-word.lop-sign", null, "Flow");
  const combo = h("div.combo", { "aria-hidden": "true" }, h("span.combo-sum", null, pot, mult), h("span.combo-bar", null, left));
  const letters = park ? null : [...WORD].map((c) => h("span.letter.lop-sign", null, c));
  const el = h("div.tally", { "aria-hidden": "true" }, h("div.flow", null, word, h("span.flow-bar", null, flow)), letters && h("div.letters", null, letters));
  let up = false, hot = false, seen = -1, lastPot = -1, lastMult = -1;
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
    if (letters && s.letters !== seen) { seen = s.letters; letters.forEach((l, i) => l.classList.toggle("is-got", !!(seen & 1 << i))); }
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

// Big thumb pads. Left thumb steers. Right thumb jumps and grabs, holds a tuck, or brakes. Shown on touch screens only.
function pads(ctx, off) {
  const { game } = ctx;
  const steer = () => game.act("steer", { x: (down.has("right") ? 1 : 0) - (down.has("left") ? 1 : 0) });
  const send = (id) => {
    if (id === "brake" || id === "tuck") game.act(id, { on: down.has(id) });
    else if (id === "pop") game.act("grab", { on: down.has("pop") });      // held on the snow it is a crouch, let go it is a jump, held in the air it is a grab
    else steer();
  };
  const { down, pad, letGo } = holders(send);
  off.push(letGo);
  off.push(game.on("pause", ({ paused }) => paused && letGo()));
  off.push(game.on("freeze", letGo));
  return h("div.pads", null, h("div.pads-steer", null, pad("left", "Steer left", "left"), pad("right", "Steer right", "right")),
    h("div.pads-do", null, pad("tuck", "Tuck", "tuck", "Tuck"), pad("brake", "Brake", "plough", "Brake"), pad("pop", "Jump: hold, then let go", "pop", "Jump")));
}

// Pads you hold down. send hears the name of each one as it goes down and as it comes up; down has the ones being held.
function holders(send) {
  const down = new Set(), all = [];
  const pad = (id, name, sym, word) => {
    const press = (e) => { e.preventDefault(); if (down.has(id)) return; down.add(id); b.classList.add("is-down"); try { b.setPointerCapture(e.pointerId); } catch (err) { /* old browser */ } send(id); };
    const lift = () => { if (!down.delete(id)) return; b.classList.remove("is-down"); send(id); };
    const b = h("button.pad", { type: "button", class: "pad--" + id, "aria-label": name, onpointerdown: press, onpointerup: lift, onpointercancel: lift, onlostpointercapture: lift,
      onkeydown: (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); down.add(id); b.classList.add("is-down"); send(id); } },
      onkeyup: (e) => { if (e.key === " " || e.key === "Enter") lift(); }, onblur: lift,
      oncontextmenu: (e) => e.preventDefault() }, symbol(sym), word ? h("span.pad-word.lop-sign", null, word) : null);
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
  const start = h("button.tab.tab--freeze", { type: "button", "aria-label": "Freeze the moment", onclick: () => game.act("freeze", { on: true }) }, symbol("camera"), h("span", null, "Freeze"));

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
    h("p.hint-row.hint-touch", null, h("b", null, "Drag to look round. Use the pads to fly.")));
  // the hint goes once you are flying
  let hintTimer = 0;
  const used = (e) => { if (!game.state.frozen || hintTimer || (e.type === "keydown" ? !/^(Arrow\w+|[wasdqe])$/i.test(e.key) : !(e.target.closest && e.target.closest(".pad, canvas")))) return; hintTimer = setTimeout(() => keys.classList.add("is-gone"), 2500); };
  addEventListener("keydown", used); addEventListener("pointerdown", used);
  off.push(() => { clearTimeout(hintTimer); removeEventListener("keydown", used); removeEventListener("pointerdown", used); });

  const bar = h("div.frozen", { hidden: true }, h("div.frozen-do", null, keep, go), keys, fly);
  off.push(letGo);
  off.push(game.on("freeze", ({ frozen }) => {
    letGo();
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
    trick: () => [h("p.hint-row", null, h("b", null, "In the air")), keyed([symbol("left"), symbol("right")], "Spin"), keyed([symbol("up"), symbol("down")], "Flip"), keyed([["Space", "cap--wide"]], "Grab"), touch("Steer to spin. Tuck or Brake to flip.", "Hold Jump to grab. Let go before you land.")],
    park: () => [h("p.hint-row", null, h("b", null, "Five sections. The judges keep your best in each.")), h("p.hint-row", null, "On a box or rail, steer to turn sideways.")]
  };
  let now = "", t = 0;
  const show = (id, secs) => { if (now || save.saw(id)) return; now = id; el.replaceChildren(...L[id]()); el.classList.toggle("hint--park", id === "park"); el.classList.remove("is-gone"); t = setTimeout(() => done(id), secs * 1000); };
  const done = (id) => { if (now !== id) return; clearTimeout(t); save.see(id); el.classList.add("is-gone"); t = setTimeout(() => { now = ""; }, 400); };
  const soon = (id, ms) => { if (now === id) { clearTimeout(t); t = setTimeout(() => done(id), ms); } };
  if (park) show("park", 6); else show("steer", 8);
  const keys = (e) => { if (/^(Arrow(Left|Right)|[adAD])$/.test(e.key)) soon("steer", 1400); };
  const touched = (e) => { if (e.target.closest && e.target.closest(".pad, canvas")) soon("steer", 1600); };
  addEventListener("keydown", keys); addEventListener("pointerdown", touched);
  off.push(() => { clearTimeout(t); removeEventListener("keydown", keys); removeEventListener("pointerdown", touched); });
  off.push(game.on("hud", () => { if (s.time > 7) show("jump", 9); if (s.air && save.saw("jump")) show("trick", 8); }));
  off.push(game.on("jump", ({ air }) => { if (air > 0.7) soon("jump", 200); }));
  off.push(game.on("trick", ({ half, flip, grab, fell }) => { if (!fell && (half || flip || grab)) soon("trick", 300); }));
  return el;
}
