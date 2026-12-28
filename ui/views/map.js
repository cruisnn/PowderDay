// The pocket map beside the day ticket. Trace a run, see your record on it and start there without the chair.
import { h, draw, clock, num } from "../parts/dom.js";
import { symbol, runs } from "../parts/symbols.js";
import { COUNT, today } from "../../js/slalom.js";

const ROUTES = {
  groomed: { line: "groomed", go: "Ski Groomed", note: "Wide turns, then birch trees. Finish once and your own ghost is there to race.", stops: ["Open bowl", "Tree line", "Birch trail", "Run-out"] },
  park: { line: "park", go: "Drop into Terrain Park", note: "Three kickers, a funbox and two rails. Set a spin or grab before the lip.", stops: ["First kicker", "Rails and box", "Birch trail", "Run-out"] },
  slalom: { line: "groomed", go: "Race today's slalom", note: COUNT + " gates on Groomed. Everyone gets the same new course each day.", stops: ["First gates", "Tree line", "Birch trail", "Last gates"] },
  gate: { line: "gate", go: "Go to the gate", note: "Earn five stamps at the hut to open the deep birch run.", stops: ["Gate hut", "Powder field", "Birch glade", "Back on the piste"] }
};

const drawing = () => draw(`<svg viewBox="0 0 640 442" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <pattern id="map-firs" width="41" height="34" patternUnits="userSpaceOnUse">
      <path fill="#475b70" d="M9 0 3 12h3l-5 8h16l-5-8h3zM30 17l-7 16h14z"/>
      <path fill="#fff" d="m9 0-3 6 3-1 3 1zM30 17l-3 7 3-2 3 2z"/>
    </pattern>
    <path id="map-groomed" d="M305 92C276 146 340 185 305 245S266 338 334 391"/>
    <path id="map-park" d="M305 92C396 114 443 151 396 185S328 205 305 245C270 305 266 338 334 391"/>
    <path id="map-gate" d="M305 92C220 131 134 140 183 192S116 236 177 278 169 335 250 355Q304 367 334 391"/>
  </defs>
  <path fill="#1496d4" d="M0 0h640v243H0z"/>
  <circle cx="500" cy="73" r="42" fill="#fff"/>
  <path fill="#c9dcea" d="M0 115 64 72l45 29 50-18 151 40 121-17 55 16 70-59 84 58v321H0z"/>
  <path fill="#f3f7fb" d="M0 232 133 127l43 4L280 22l27 26 25-14 117 106 55-19 136 82v239H0z"/>
  <path fill="#e2eef7" d="m280 22-36 81 44-33 17 22 26-33 61 65-45-6 138 109 155 47v-71l-136-82-55 19L332 34l-25 14zM0 232l133-105-18 50 62-24L0 316z"/>
  <path fill="url(#map-firs)" d="M0 222l100-57 37 40 143 64 53 25 110-80 51 26 146-51v253H0z"/>
  <path fill="#fff" d="M0 381q100-35 240-3t220-1 180-20v85H0z"/>
  <g fill="none" stroke="#fff" stroke-linecap="round" stroke-width="38"><use href="#map-groomed"/><use href="#map-gate"/><use href="#map-park"/></g>
  <g stroke="#0d1e31" stroke-width="3" fill="none">
    <path d="M348 395 314 89M327 193h20v33h-25v-8m16 0h9M340 298h20v33h-25v-8m16 0h9"/>
    <path d="M372 125h22v-9m-3 36h22v-9m-51 58h22v-9" stroke-width="5"/>
  </g>
  <g class="map-trails" stroke-linecap="round" fill="none"><use data-line="gate" href="#map-gate"/><use data-line="park" href="#map-park"/><use data-line="groomed" href="#map-groomed"/></g>
  <g fill="#0d1e31">
    <path d="M264 66 305 92M334 391l55 6" stroke="#0d1e31" stroke-width="3"/><path d="M144 43h123v34H144zM382 379h138v36H382z"/>
    <text x="205" y="66">Summit</text><text x="451" y="404">Village</text>
  </g>
  <g class="map-pin"><circle r="14" stroke="#fff" stroke-width="5" fill="#0b1017"/><circle r="5" fill="#5cc8f2"/></g>
</svg>`);

export function trailMap(ctx) {
  const { game, content, save } = ctx, R = runs(content);
  let id = "groomed";
  const picture = drawing(), pin = picture.querySelector(".map-pin");
  const stop = h("output.map-stop", { for: "map-range" });
  const range = h("input", { type: "range", id: "map-range", min: 0, max: 100, value: 0, oninput: () => trace() });
  const note = h("p.map-note"), record = h("p.map-record.lop-num");
  const go = h("button.lop-btn.map-go", { type: "button", disabled: true, onclick: () => game.act("drop", { run: id }) });

  function trace() {
    const at = +range.value, route = ROUTES[id], line = picture.querySelector("#map-" + route.line);
    const p = line.getPointAtLength(line.getTotalLength() * at / 100);
    pin.setAttribute("transform", `translate(${p.x} ${p.y})`);
    stop.textContent = at === 0 ? "Summit" : at === 100 ? "Village" : route.stops[Math.floor(at / 25)];
    range.setAttribute("aria-valuetext", at + "%, " + stop.textContent);
  }
  function best() {
    const run = save.data.runs[id], race = save.data.slalom;
    if (id === "slalom") return race && race.day === today() ? "Today's best " + race.hits + "/" + COUNT + " · " + clock(race.time) : "New course today";
    const stamps = id === "gate" ? save.stampCount() + " of 5 stamps" : "";
    return run && run.count ? [stamps, "Best " + clock(run.best), num(run.top) + " km/h"].filter(Boolean).join(" · ") : stamps || "No time set yet";
  }
  function paint() {
    for (const line of picture.querySelectorAll("[data-line]")) line.classList.toggle("is-on", line.dataset.line === ROUTES[id].line);
    picture.querySelector(".map-trails").append(picture.querySelector(".is-on"));
    go.textContent = ROUTES[id].go; note.textContent = ROUTES[id].note; record.textContent = best();
    trace();
  }
  const pick = (key, name) => h("label", null, h("input", { type: "radio", name: "map-run", value: key, checked: key === id, onchange: () => { id = key; paint(); } }), h("span", null, name));

  const el = h("section.map-card", { "aria-labelledby": "map-title" },
    h("div.map-top", null, h("h2.lop-sign", { id: "map-title" }, "Trail map"),
      h("button.lop-link.linkish", { type: "button", "aria-haspopup": "dialog", onclick: () => ctx.open("sky") }, symbol("forecast"), "Sky and snow")),
    h("fieldset.map-runs", null, h("legend.lop-sr", null, "Pick a run"), pick("groomed", R.groomed.name), pick("park", "Terrain Park"), pick("slalom", "Slalom"), pick("gate", R.gate.name)),
    h("div", { "aria-live": "polite" }, note, record),
    go,
    h("div.map-picture", null, picture, h("label", { for: "map-range" }, "Trace the run", stop), range));
  const off = save.on(() => { record.textContent = best(); });
  paint();
  return { el, ready() { go.disabled = false; }, destroy: off };
}
