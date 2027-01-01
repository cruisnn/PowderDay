// 7.7 The finish. What is left of your ticket, lying on the snow.
import { h, num, clock, clockWords, ja } from "../parts/dom.js";
import { symbol, runs } from "../parts/symbols.js";
import { torn, inkStamp } from "../parts/things.js";
import { MEDALS } from "../../js/style.js";

const MEDAL = ["", "Bronze", "Silver", "Gold"];

export function finishView(ctx, { result }) {
  const { game, content, safety, save } = ctx;
  const el = h("section", { "aria-label": "Finished" });
  const again = h("button.lop-btn", { type: "button", onclick: () => game.act("again") }, symbol("again"), "Go again");
  const lift = h("button.lop-btn.lop-btn--quiet", { type: "button", onclick: () => game.act("ride") }, "Ride the lift");
  const home = h("button.lop-btn.lop-btn--quiet", { type: "button", onclick: () => game.act("home") }, "Village");
  const share = h("button.lop-btn.lop-btn--quiet", { type: "button", onclick: () => ctx.open("shelf", { initialMode: "milestone" }) }, "Share Card");

  const paint = (r) => {
    const run = runs(content)[r.run] || runs(content).groomed, mine = save.data.runs[r.run];
    // The slopestyle course is judged: the score is the big figure and the time is one of the small ones.
    const judged = !!r.judged, pts = (n) => judged ? n.toFixed(1) : num(n), n = r.n || {}, scored = judged || r.score > 0;
    const mark = r.medalNew ? [MEDAL[r.medal] + "|medal", MEDAL[r.medal] + " medal"] : r.first ? ["First|run", "First time down"] : r.higher && scored ? ["New|best", "Your best score yet"] : r.faster ? ["New|best", "Your fastest time yet"] : null;
    const steps = MEDALS[r.run] || [], next = steps[r.medal || 0];
    // The highlights: the best one trick, the longest time off the ground and the best string. On the course the trick is the one the judges liked most.
    const high = r.high || {}, top = judged ? (r.sections || []).reduce((a, b) => b.pts > (a ? a.pts : 0) ? b : a, null) : null;
    const best = top ? [pts(top.pts), top.trick] : !judged && n.best ? [num(n.best), high.trick] : null;
    const combo = judged ? (high.count > 1 ? [num(high.count), "tricks in a row"] : null) : n.combo ? [num(n.combo), high.mult > 1 ? "at times " + (Math.round(high.mult * 10) / 10) : ""] : null;
    const cell = (label, value, unit) => h("div", null, h("dt", null, label), h("dd.lop-num", null, value, unit ? h("i", null, " " + unit) : null));
    const lines = () => [best && cell("Best Single Trick", ...best), n.air > 0.5 ? cell("Longest Air", n.air.toFixed(1), "s") : null, combo && cell("Best Combo", ...combo)];
    const slip = r.run === "gate" ? h("aside.slip", { "aria-label": "About this run" },
      h("p.slip-lead", null, safety.HONEST.game),
      h("p.lop-body", null, safety.HONEST.course),
      h("button.lop-link.linkish", { type: "button", "aria-haspopup": "dialog", onclick: () => ctx.open("training") }, "Where to learn")) : null;
    el.replaceChildren(h("div.stubend", { class: slip ? "has-slip" : "" },
      h("div.stubend-paper", null,
        torn("finish-" + r.run),
        h("h1.stubend-run.lop-sign", { tabindex: "-1", "data-start": true }, symbol(run.sym), h("span", null, run.name), ja(run.ja)),
        mark ? inkStamp({ big: mark[0], ring: "Powder Day    Powder Day    ", seed: r.run, cls: "stubend-ink" }) : null,
        scored
          ? h("p.stubend-time.lop-num", null, h("span.lop-sr", null, "Score: " + pts(r.score) + (judged ? " out of 100" : "")), h("span", { "aria-hidden": "true" }, pts(r.score)), h("i.stubend-of", { "aria-hidden": "true" }, judged ? "of 100" : "points"))
          : h("p.stubend-time.lop-num", null, h("span.lop-sr", null, "Time: " + clockWords(r.time)), h("span", { "aria-hidden": "true" }, clock(r.time))),
        mark ? h("p.stubend-mark", null, mark[1])
          : scored ? (mine && mine.score !== undefined ? h("p.stubend-mark", null, "Your best is ", h("b.lop-num", null, pts(mine.score))) : null)
          : mine && mine.best ? h("p.stubend-mark", null, "Your best is ", h("b.lop-num", null, clock(mine.best))) : null,
        judged && r.sections ? h("ol.stubend-card", { "aria-label": "The judges' card" }, r.sections.map((sec) =>
          h("li", null, h("span.card-name", null, sec.name), h("span.card-trick", null, sec.trick || "Rode past"), h("b.lop-num", null, pts(sec.pts))))) : null,
        h("p.medals", null, h("span.lop-sr", null, r.medal ? MEDAL[r.medal] + " medal. " : "No medal yet. "),
          steps.map((_, i) => h("span.medal", { "aria-hidden": "true", class: "is-" + ["bronze", "silver", "gold"][i] + (i < (r.medal || 0) ? " is-won" : "") })),
          h("span.medals-next", null, next ? MEDAL[(r.medal || 0) + 1] + " at " + num(next) : "Nothing left to win here")),
        (r.goals || []).length ? h("ul.stubend-goals", { "aria-label": "Goals done on this run" }, r.goals.map((g) => h("li", null, symbol("tick"), h("span", null, g.words)))) : null,
        judged
          ? h("dl.stubend-more", null, cell("Time", clock(r.time)), cell("Top speed", num(r.top), "km/h"), lines())
          : h("dl.stubend-more", null, scored ? cell("Time", clock(r.time)) : null, cell("Top speed", num(r.top), "km/h"), lines(), n.near ? cell("Close ones", num(n.near), high.tight ? num(high.tight) + (high.tight > 1 ? " tight lines" : " tight line") : "") : null),
        h("div.stubend-go", null, again, lift, home, share)),
      slip));
    ctx.say((judged ? `Finished. ${run.name}. Score ${pts(r.score)} out of 100. Time ${clockWords(r.time)}.`
      : `Finished. ${run.name}, ${clockWords(r.time)}. Score ${pts(r.score)}. Top speed ${num(r.top)} kilometres an hour. Vertical drop ${num(r.drop)} metres.`) + (best && best[1] ? ` Best trick: ${best[1]}.` : "") + (mark ? " " + mark[1] + "." : ""));
  };
  let want = false;
  const focus = () => { want = true; const t = el.querySelector("[data-start]"); if (t) t.focus({ preventScroll: true }); };
  if (result) paint(result);
  return { el, leaves: 240, result(r) { paint(r); if (want) focus(); }, focus };
}
