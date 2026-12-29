// The same reading list opens from a station or from the village.
import { h } from "../parts/dom.js";
import { closeButton, firstHeading } from "../parts/sheet.js";

const css = new URL("../gate/resources.css", import.meta.url).href;
if (typeof document !== "undefined") document.head.append(h("link", { rel: "stylesheet", href: css }));

export const libraryName = "Real Resources, Gear & Conditions";

export function resources({ safety, content }) {
  const { FORECASTS, TRAINING, HONEST, SOURCES, FILM_NOTES, TERRAIN } = safety;
  const link = (url, name, title) => h("a", { href: url, title, target: "_blank", rel: "noopener noreferrer" },
    name, h("span", { "aria-hidden": true }, " ↗"), h("span.lop-sr", null, " (opens in a new tab)"));
  const list = rows => h("ul", { role: "list" }, rows.map(t => h("li", null, link(t.url, t.name),
    h("small", null, [t.by, t.where].filter(Boolean).join(", ")))));
  const group = (title, open, ...kids) => h("details", { open }, h("summary", null, title), ...kids);
  const films = FILM_NOTES.map(({ id, topic, note }) => {
    const film = content.FILMS.find(f => f.id === id);
    return film && h("li", null, link(film.url, topic, film.title), h("small", null, film.length), h("p", null, note));
  });
  return h("div.resource-list", null,
    group("Official Forecasts & Public Guidance", false, h("p", null, HONEST.plan),
      list([SOURCES.hokkaido, ...FORECASTS, SOURCES.nisekoRules])),
    group("Real Avalanche Courses & Free Study", false, h("p", null, HONEST.course), list(TRAINING)),
    group("Backcountry Gear & Weather", true,
      h("h3", null, "Blaize Kelly’s Hokkaido films"), h("ul", { role: "list" }, films),
      h("p", null, TERRAIN, " ", link(SOURCES.slope.url, SOURCES.slope.name))));
}

export function trainingPanel(ctx) {
  const view = { label: libraryName };
  view.el = h("div.train", null,
    h("header.panel-top", null, firstHeading("h2", "lop-small-title", libraryName), closeButton(() => view.close())),
    h("p.training-reminder", null, ctx.safety.HONEST.reminder), resources(ctx));
  return view;
}
