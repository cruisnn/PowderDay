// 7.8 The noticeboard outside the lodge. Visual Daily Snow Report grid, interactive mini trail sign maker,
// official channels strip, credit rules, and the rope.
import { h } from "../parts/dom.js";
import { symbol } from "../parts/symbols.js";
import { pin, snowCap } from "../parts/things.js";
import { closeButton, firstHeading } from "../parts/sheet.js";
import { officialChannels } from "./films.js";

export const SIGN_DIFFICULTIES = [
  ["green", "Green", "Easy"],
  ["blue", "Blue", "Intermediate"],
  ["black", "Black", "Advanced"],
  ["double-black", "Double-Black", "Expert"]
];

export const linkList = (content) => h("ul.links-list", { role: "list" }, Object.values(content.LINKS).map((l) => h("li", null,
  h("a.link-strip", { href: l.url, target: "_blank", rel: "noopener noreferrer" },
    h("span.link-name.lop-sign", null, l.label), h("span.link-handle", null, l.handle), h("span.link-note", null, l.note), symbol("out"), h("span.lop-sr", null, "(opens in a new tab)")))));

function trailBadge(level) {
  if (level === "green") return h("span.trail-mark.trail-mark--green", { "aria-hidden": "true" });
  if (level === "blue") return h("span.trail-mark.trail-mark--blue", { "aria-hidden": "true" });
  if (level === "black") return h("span.trail-mark.trail-mark--black", { "aria-hidden": "true" });
  return h("span.trail-mark.trail-mark--double", { "aria-hidden": "true" },
    h("span.trail-diamond"),
    h("span.trail-diamond"));
}

function trailSignMaker() {
  let runName = "Powder Bowl";
  let difficulty = "blue";

  const previewBadge = h("span.tsm-preview-badge");
  const previewTitle = h("strong.tsm-preview-name.lop-sign", null, runName);
  const previewLevel = h("span.tsm-preview-level", null, "Blue · Intermediate");
  const preview = h("div.tsm-preview", { "data-level": difficulty, "aria-live": "polite" },
    previewBadge,
    h("div.tsm-preview-words", null, previewTitle, previewLevel),
    h("span.tsm-preview-brand", null, "Love of Powder"));

  const nameInput = h("input.tsm-input", {
    type: "text",
    value: runName,
    maxlength: 28,
    placeholder: "Type a run name...",
    "aria-label": "Trail sign run name",
    oninput: (e) => {
      runName = (e.target.value || "").trim() || "Powder Bowl";
      paint();
    }
  });

  const levelButtons = SIGN_DIFFICULTIES.map(([id, label]) =>
    h("button.tsm-level-btn", {
      type: "button",
      "data-level-btn": id,
      "aria-pressed": String(id === difficulty),
      onclick: () => {
        difficulty = id;
        for (const btn of levelButtons) btn.setAttribute("aria-pressed", String(btn.dataset.levelBtn === id));
        paint();
      }
    }, label));

  function paint() {
    const entry = SIGN_DIFFICULTIES.find(([id]) => id === difficulty) || SIGN_DIFFICULTIES[1];
    preview.setAttribute("data-level", difficulty);
    previewBadge.replaceChildren(trailBadge(difficulty));
    previewTitle.textContent = runName;
    previewLevel.textContent = entry[1] + " · " + entry[2];
  }
  paint();

  return h("section.bill.bill--signmaker", { "aria-labelledby": "bill-signmaker" },
    pin(),
    h("h3.lop-small-title", { id: "bill-signmaker" }, "Preview Your Own Trail Sign"),
    h("p.tsm-sub", null, "Type a run name and pick a difficulty to preview a Love of Powder trail sign."),
    h("div.tsm-controls", null,
      nameInput,
      h("div.tsm-levels", { role: "group", "aria-label": "Trail difficulty" }, levelButtons)),
    preview);
}

export function boardPanel(ctx) {
  const { content } = ctx, view = { label: "The noticeboard" }, C = content.CREDIT, R = content.DAILY_REPORT;
  const snowTiles = [
    ["New Snow", R.newSnowCm + " cm"],
    ["Base", R.baseCm + " cm"],
    ["Temp", R.temperatureC + "°C"],
    ["Wind", R.wind]
  ];

  view.el = h("div.board", null,
    snowCap("board", { w: 900, depth: 17, sag: 12 }),
    h("header.panel-top", null,
      h("div.board-head-group", null,
        firstHeading("h2", "lop-title", "Snow Report & Noticeboard"),
        h("span.hub-sync-pill", null, "Synced with the 3D Lodge")),
      closeButton(() => view.close())),
    h("section.board-snow-grid", { "aria-labelledby": "board-snow-head" },
      h("div.board-snow-head-row", null,
        h("h3.lop-small-title", { id: "board-snow-head" }, "Daily Snow Report"),
        h("span.board-snow-date", null, R.date + (R.sample ? " · Fictional sample" : ""))),
      h("dl.snow-tiles", null,
        snowTiles.map(([label, value]) =>
          h("div.snow-tile", null,
            h("dt", null, label),
            h("dd.lop-num", null, value)))),
      h("p.snow-avalanche", null, h("strong", null, "Avalanche Note: "), R.avalanche),
      h("p.snow-slot", null, R.slot)),
    officialChannels(content),
    h("div.board-pins", null,
      trailSignMaker(),
      h("section.bill.bill--credit", { "aria-labelledby": "bill-credit" }, pin(),
        h("h3.bill-head", { id: "bill-credit" }, C.headline),
        h("ol.bill-rules", null, C.rules.map((r) => h("li", null, r))),
        h("div.form-slip", null, h("p.lop-fine", null, "How a credit reads"), C.template.map((t) => h("p.form-line", null, t)))),
      h("section.bill.bill--links", { "aria-label": "Find us" }, pin(), linkList(content)),
      h("section.bill.bill--rope", { "aria-label": "Beyond the ropes" }, h("span.rope", { "aria-hidden": "true" }), symbol("gate"),
        h("p", null, content.BEYOND_THE_ROPES),
        h("button.lop-link.linkish", { type: "button", "aria-haspopup": "dialog", onclick: () => ctx.open("training") }, "Training and forecasts")),
      h("p.sign-off", null, content.SIGN_OFF)));
  return view;
}
