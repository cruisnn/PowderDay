import { h, num } from "../parts/dom.js";
import { symbol } from "../parts/symbols.js";
import { drawnGlass, drawnGhost, loadManifest } from "../parts/glass.js";
import { closeButton, firstHeading } from "../parts/sheet.js";
import { createStoryCardStudio } from "../parts/story-card.js";

const action = (label, onclick, cls = "") => h("button.trophy-action", { type: "button", onclick, class: cls }, label);
const field = (label, input) => h("label.trophy-field", null, label, input);
const customResorts = save => save.customResorts?.() || [];

export function buildPassportText(content, save) {
  const resorts = [...content.RESORTS, ...customResorts(save)];
  const picked = resorts.filter(r => save.hasGlass(r.id));
  if (!picked.length) return "Love of Powder Resort Passport: 0 of " + resorts.length + " resorts collected so far.";
  return "Love of Powder Resort Passport (" + picked.length + " of " + resorts.length + "): " + picked.map(r => r.name).join(", ");
}

function memoryFields(story = {}) {
  const season = h("input", { name: "season", placeholder: "Jan 2027", maxlength: 32, value: story.season || "" });
  const text = h("textarea", { name: "story", maxlength: 600, rows: 3, placeholder: "Best run, snow depth, who you skied with..." });
  text.value = story.text || "";
  return {
    fields: [field("Season / Year", season), field("Personal trip story", text)],
    value: () => ({ season: season.value, text: text.value })
  };
}

function customForm(regions, add, cancel) {
  const name = h("input", { name: "name", required: true, maxlength: 48, placeholder: "Resort name" });
  const where = h("input", { name: "where", maxlength: 60, placeholder: "Town, country" });
  const region = h("select", { name: "region" }, Object.entries({ ...regions, other: "Other" })
    .map(([key, label]) => h("option", { value: key }, label)));
  region.value = "other";
  const high = h("input", { name: "high", type: "number", min: 1, max: 8999, placeholder: "Metres" });
  const memory = memoryFields();
  const form = h("form.trophy-custom", { onsubmit(e) {
    e.preventDefault();
    const { text, season } = memory.value();
    if (!add({ name: name.value, where: where.value, region: region.value, high: high.value, story: text, season })) {
      name.focus?.();
      return;
    }
    form.reset?.();
    region.value = "other";
  } }, h("h3", null, "Add Custom Resort"), h("p.trophy-note", null, "Only the resort name is required. Your new glass arrives stamped."),
  field("Resort name", name), field("Location / Country", where), field("Region", region), field("Elevation in m", high),
  memory.fields, h("div.trophy-actions", null, h("button.trophy-action.primary", { type: "submit" }, "Add to Shelf"), action("Cancel", cancel)));
  return { form, name };
}

async function glassPictures(ctx) {
  const flag = ctx.flags?.manifest;
  if (!ctx.glasses || flag === "none") return null;
  const lodge = !flag && await loadManifest(ctx.glasses("lodge/manifest.json"));
  const manifest = lodge || await loadManifest(ctx.glasses(flag === "broken" ? "nothing-here.json" : "manifest.json"));
  if (!manifest) return null;
  return id => {
    const file = id ? manifest.glasses[id]?.img : manifest.ghost;
    return file && ctx.glasses((lodge ? "lodge/" : "") + file);
  };
}

function illustration(r, pictures, ghost = false) {
  const fallback = () => ghost ? drawnGhost() : drawnGlass(r.id, r.name);
  const src = pictures?.(ghost ? null : r.id);
  if (!src) return fallback();
  const image = h("img", { src, alt: "", width: 360, height: 480, decoding: "async", draggable: "false" });
  image.onerror = () => image.replaceWith?.(fallback());
  return image;
}

export function sillPanel(ctx, props = {}) {
  const { content, save } = ctx, T = content.TROPHY;
  const view = { label: T.ask };
  const regions = { ...content.REGIONS, custom: "Custom" };
  const drafts = new Map();
  let filter = "all", query = "", selected, groups, items, pictures, studio, closed = false;
  const status = h("p.trophy-status", { role: "status" });
  const say = text => { status.textContent = text; ctx.say?.(text); };
  const tally = h("strong"), fill = h("span.sill-progress-fill");
  const progress = h("div.sill-progress", { role: "progressbar", "aria-label": "Trophy shelf progress", "aria-valuemin": 0 }, fill);
  const inspector = h("section.swing", { id: "swing", "aria-label": "Selected mountain" });
  const line = h("div.trophy-line", { role: "toolbar", "aria-label": "Use left and right to inspect trophies" });
  const empty = h("p.trophy-empty", null, "No matching trophies. Try another region or search.");
  const studioHost = h("div.trophy-drawer");
  const addButton = action("+ Add Custom Resort", () => show(drawer.form.hidden ? "add" : "browse"), "primary");
  const cardButton = action("Create Story Card", () => show(studioHost.hidden ? "shelf" : "browse"));
  const drawer = customForm(content.REGIONS, addResort, () => show("browse"));
  const search = h("input.sill-search", { type: "search", placeholder: "Search resorts or countries",
    "aria-label": "Search trophies", oninput(e) {
      query = e.target.value.trim().toLowerCase();
      applyFilter();
      line.scrollLeft = 0;
    } });
  const filters = Object.entries({ all: "All", ...regions, collected: "Collected" }).map(([key, label]) => {
    const count = h("span");
    const button = h("button.trophy-filter", { type: "button", "data-filter": key, onclick() {
      filter = key;
      applyFilter();
      line.scrollLeft = 0;
    } }, label, count);
    return { key, count, button };
  });

  function show(page) {
    const adding = page === "add", browsing = page === "browse";
    drawer.form.hidden = !adding;
    browse.hidden = !browsing;
    studioHost.hidden = adding || browsing;
    addButton.setAttribute("aria-expanded", String(adding));
    cardButton.setAttribute("aria-expanded", String(!studioHost.hidden));
    status.textContent = "";
    if (adding) drawer.name.focus?.();
    else if (!browsing) {
      const featuredResort = selected?.home ? undefined : selected?.r;
      if (!studio) {
        studio = createStoryCardStudio({ content, save, initialMode: page, featuredResort, milestone: props.milestone,
          brandIconSrc: ctx.asset?.("brand/icon-512.png"), wordmarkSrc: ctx.asset?.("brand/wordmark.png"), onSay: ctx.say });
        studioHost.append(action("Back to Trophies", () => show("browse")), studio.el);
      } else studio.update({ mode: page, featuredResort });
      studioHost.querySelector?.("button")?.focus?.();
    } else {
      ends();
      selected?.button.focus?.({ preventScroll: true });
    }
  }

  function addResort(values) {
    const resort = save.addCustomResort(values);
    if (!resort) { say("Enter a resort name."); return false; }
    filter = "custom";
    query = search.value = "";
    applyFilter();
    const added = items.find(item => item.r.id === resort.id);
    select(added);
    show("browse");
    added.button.scrollIntoView?.({ block: "nearest", inline: "center" });
    say(resort.name + " added and stamped.");
    return true;
  }

  function removeResort(r) {
    drafts.delete(r.id);
    save.removeCustomResort(r.id);
    if (!selected) { filter = "all"; query = search.value = ""; applyFilter(); }
    selected?.button.focus?.();
    say(r.name + " removed from your shelf.");
  }

  function select(item) {
    if (selected === item) return;
    selected?.button.setAttribute("aria-pressed", "false");
    if (selected) selected.button.tabIndex = -1;
    selected = item;
    inspector.hidden = !item;
    inspector.replaceChildren();
    if (!item) return;
    item.button.setAttribute("aria-pressed", "true");
    item.button.tabIndex = 0;
    const { r, home, custom } = item;
    const detail = h("div.trophy-detail", null,
      h("p.trophy-kicker", null, home ? "Powder Day" : [custom && "Custom", content.REGIONS[r.region] || "Other"].filter(Boolean).join(" / ")),
      h("h3", null, r.name), h("p.trophy-place", null, [r.where, r.high && num(r.high) + " m"].filter(Boolean).join(" · ")),
      r.note && h("p.trophy-note", null, r.note));
    inspector.append(detail);
    if (home) {
      inspector.append(action("Create Powder Day Milestone", () => show("milestone"), "primary"));
      return;
    }
    item.stamp = action("", () => {
      const stamped = save.toggleGlass(r.id);
      say(r.name + (stamped ? " stamped." : " stamp removed.") + " " + tally.textContent + ".");
    });
    paintStamp(item);
    detail.append(item.stamp);
    if (custom) {
      const confirm = h("div.trophy-actions", null, h("p", null, "Remove this resort and its memory?"),
        action("Yes, remove", () => removeResort(r), "danger"), action("Cancel", () => {
          confirm.hidden = true;
          remove.hidden = false;
          remove.focus?.();
        }));
      const remove = action("Remove Custom Resort", () => {
        confirm.hidden = false;
        remove.hidden = true;
        confirm.querySelector?.("button")?.focus?.();
      }, "danger");
      confirm.hidden = true;
      detail.append(remove, confirm);
    }
    const memory = memoryFields(drafts.get(r.id) || save.getResortStory(r.id) || {});
    function store() {
      save.setResortStory(r.id, memory.value());
      drafts.delete(r.id);
    }
    const saved = h("p.trophy-status", { role: "status" });
    const editor = h("div.trophy-editor", { oninput() {
      drafts.set(r.id, memory.value());
      saved.textContent = "";
    } }, memory.fields, h("div.trophy-actions", null,
        action("Save Memory", () => {
          store();
          saved.textContent = save.getResortStory(r.id) ? "Memory saved for " + r.name + "." : "Memory cleared.";
        }, "primary"),
        action("Make Story Card for This Mountain", () => {
          if (drafts.has(r.id)) store();
          show("mountain");
        })), saved);
    inspector.append(editor);
  }

  function paintStamp(item) {
    const has = save.hasGlass(item.r.id);
    item.stamp.textContent = has ? "Skied on Shelf" : "Stamp as Skied";
    item.stamp.setAttribute("aria-pressed", String(has));
  }

  function makeItem(r, group) {
    const art = h("span.trophy-art", { "aria-hidden": "true" });
    const mark = h("span.trophy-mark");
    const button = h("button.trophy-glass", { type: "button", "data-id": r.id, tabindex: -1, "aria-pressed": "false",
      "aria-controls": "swing", onclick: () => select(item) },
      art, h("span.trophy-caption", null, h("strong", null, r.name), mark));
    const item = { r, button, mark, li: h("li", null, button), home: group === "home", custom: group === "custom",
      draw() {
        art.replaceChildren(illustration(r, pictures), illustration(r, pictures, true));
      } };
    item.draw();
    return item;
  }

  function buildLine() {
    const custom = customResorts(save);
    groups = Object.entries({ ...regions, home: "Powder Day" }).map(([key, label]) => {
      const rows = key === "home" ? [T.home] : key === "custom" ? custom : content.RESORTS.filter(r => r.region === key);
      const list = rows.map(r => makeItem(r, key));
      const ul = h("ul.trophy-group", { "aria-label": label, "data-region": key }, list.map(item => item.li));
      return { list, ul };
    });
    items = groups.flatMap(g => g.list);
    line.replaceChildren(...groups.map(g => g.ul), empty);
  }

  const stamped = item => item.home ? save.gateUnlocked() : save.hasGlass(item.r.id);
  function matches(item, key) {
    if (key === "all") return true;
    if (key === "collected") return stamped(item);
    if (key === "custom") return item.custom;
    return item.r.region === key;
  }
  function applyFilter() {
    for (const { key, button } of filters) button.setAttribute("aria-pressed", String(key === filter));
    for (const item of items) {
      const r = item.r;
      const text = [r.name, r.where, content.REGIONS[r.region], r.note].join(" ").toLowerCase();
      item.li.hidden = !matches(item, filter) || !text.includes(query);
    }
    for (const { ul, list } of groups) ul.hidden = list.every(item => item.li.hidden);
    const visible = items.filter(item => !item.li.hidden);
    empty.hidden = !!visible.length;
    if (!visible.includes(selected)) select(visible.find(item => item.r.id === selected?.r.id) || visible[0]);
    ends();
  }

  function paint() {
    const resorts = items.filter(item => !item.home);
    const count = resorts.filter(stamped).length;
    tally.textContent = count + " of " + resorts.length;
    progress.setAttribute("aria-valuenow", String(count));
    progress.setAttribute("aria-valuemax", String(resorts.length));
    if (fill.style) fill.style.width = 100 * count / Math.max(1, resorts.length) + "%";
    for (const item of items) {
      const has = stamped(item);
      item.button.classList.toggle("is-full", has);
      item.mark.textContent = item.home ? save.stampCount() + "/5 stamps" : has ? "✓ Skied" : "Unstamped";
    }
    if (selected?.stamp) paintStamp(selected);
    for (const { key, count } of filters) count.textContent = String(resorts.filter(item => matches(item, key)).length);
    applyFilter();
  }

  function arrow(direction, icon) {
    return h("button.trophy-arrow", { type: "button", "aria-label": "Along the shelf, " + icon,
      onclick: () => line.scrollBy?.({ left: direction * line.clientWidth * .8, behavior: ctx.calm?.() ? "auto" : "smooth" }) }, symbol(icon));
  }
  const back = arrow(-1, "left"), forward = arrow(1, "right");
  function ends() {
    back.disabled = line.scrollLeft < 2;
    forward.disabled = line.scrollLeft + line.clientWidth >= line.scrollWidth - 2;
  }
  line.addEventListener("scroll", ends, { passive: true });
  line.addEventListener("keydown", e => {
    const visible = items.filter(item => !item.li.hidden);
    const at = visible.findIndex(item => item.button === document.activeElement);
    const to = { ArrowRight: at + 1, ArrowLeft: at - 1, Home: 0, End: visible.length - 1 }[e.key];
    if (at < 0 || to === undefined) return;
    e.preventDefault();
    if (!visible[to]) return;
    select(visible[to]);
    selected.button.focus?.({ preventScroll: true });
    selected.button.scrollIntoView?.({ block: "nearest", inline: "nearest" });
  });

  const copy = action("Copy My Resort List", async () => {
    const text = buildPassportText(content, save);
    try {
      await globalThis.navigator.clipboard.writeText(text);
      say("Resort list copied.");
    } catch { say(text); }
  }, "sill-copy-btn");
  const browse = h("div.trophy-browse", null,
    h("div.trophy-tools", null,
      h("div.trophy-filters", { role: "group", "aria-label": "Filter trophies" }, filters.map(f => f.button)),
      search, h("div.trophy-actions", null, back, forward)),
    line, inspector);
  drawer.form.hidden = true;
  studioHost.hidden = true;
  addButton.setAttribute("aria-expanded", "false");
  cardButton.setAttribute("aria-expanded", "false");
  view.el = h("div.trophy-cabinet", null,
    h("header.trophy-head", null,
      h("div", null, h("p.trophy-kicker", null, "Love of Powder"), firstHeading("h2", "trophy-title", T.ask),
        h("p.trophy-note", null, "Our family brings home a shot glass from every ski trip. Mark the mountains you’ve skied across " + content.RESORTS.length + " resorts, or add your own. Save your memories and make a Love of Powder card to share.")),
      h("div.trophy-total", null, h("p", null, tally, " stamped"), progress),
      closeButton(() => view.close?.(), "Close"),
      h("div.trophy-actions", null, addButton, cardButton, copy)),
    status, drawer.form, studioHost, browse);

  buildLine();
  paint();
  const off = save.on((data, what) => {
    if (what === "reset") {
      drafts.clear();
      select(undefined);
      studio?.destroy();
      studio = null;
      studioHost.replaceChildren();
      show("browse");
    }
    if (what === "glasses" || what === "stamps" || what === "reset") {
      const current = items.filter(item => item.custom);
      const custom = customResorts(save);
      if (custom.length !== current.length || custom.some((r, i) => r.id !== current[i].r.id)) buildLine();
      paint();
    }
    if (!studioHost.hidden && what !== "profile") studio?.update();
  });
  const observer = typeof ResizeObserver === "function" ? new ResizeObserver(ends) : null;
  observer?.observe(line);
  glassPictures(ctx).then(found => {
    if (!found || closed) return;
    pictures = found;
    for (const item of items) item.draw();
  });
  if (props.initialMode || props.milestone) show(props.initialMode || "milestone");
  view.onEscape = () => {
    if (drawer.form.hidden && studioHost.hidden) return false;
    show("browse");
    return true;
  };
  view.destroy = () => {
    closed = true;
    off();
    observer?.disconnect();
    studio?.destroy();
  };
  return view;
}
