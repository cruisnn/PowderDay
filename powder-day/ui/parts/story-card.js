import { h, num } from "./dom.js";

// Both the game and the website can open a studio independently of the cabinet.
const styles = new URL("../../site/trophies.css", import.meta.url).href;
if (globalThis.document?.head?.append && !document.querySelector?.('link[href="' + styles + '"]')) {
  document.head.append(h("link", { rel: "stylesheet", href: styles }));
}

const clean = value => String(value ?? "").trim().replaceAll(String.fromCharCode(8212), "-");
const handle = value => clean(value).replace(/^@+/, "").replace(/\s/g, "");
const credit = profile => [clean(profile?.name), handle(profile?.handle) && "@" + handle(profile.handle)].filter(Boolean).join("  ");
const plural = (n, word) => num(n) + " " + word + (n === 1 ? "" : "s");
const place = r => [r?.where, r?.high && num(r.high) + " m"].filter(Boolean).join("  /  ");
const isCustom = r => r?.custom || r?.id?.startsWith("custom-");

function training({ milestone = {}, stampCount, save, data }) {
  const runs = Object.values((save?.data ?? data)?.runs ?? {});
  return {
    stamps: stampCount ?? milestone?.stampCount ?? save?.stampCount?.() ?? 0,
    runs: milestone?.runs ?? runs.reduce((sum, r) => sum + (r?.count || 0), 0),
    score: milestone?.bestScore ?? Math.max(0, ...runs.map(r => r?.score || 0)),
    speed: milestone?.bestSpeed ?? Math.max(0, ...runs.map(r => r?.top || 0))
  };
}

export function buildStoryCardCaption(options = {}) {
  const { mode, profile, resorts = [], customCount = 0, featuredResort: resort, featuredStory: story } = options;
  const by = credit(profile);
  let lines;
  if (mode === "milestone") {
    const m = training(options);
    lines = ["Powder Day / Avalanche Training", m.stamps + "/5 stamps" + (m.stamps === 5 ? " · Gate unlocked!" : ""),
      [plural(m.runs, "run"), m.score && num(m.score) + " pts", m.speed && num(m.speed) + " km/h"].filter(Boolean).join(" · ")];
  } else if (mode === "mountain") {
    lines = [[resort?.name, place(resort), story?.season].filter(Boolean).join(" · "), story?.text];
  } else {
    lines = ["My trophy shelf · " + plural(resorts.length, "mountain") + " stamped",
      resorts.slice(0, 3).map(r => r.name).join(" · "), customCount && plural(customCount, "custom resort") + " added",
      story?.text && [resort?.name, story.season, story.text].filter(Boolean).join(" · ")];
  }
  const tags = "\n\n@loveofpowder #loveofpowder #powdertothepeople";
  const body = [by && "Skier or rider: " + by, ...lines].filter(Boolean).map(clean).join("\n");
  const chars = Array.from(body);
  return (chars.length + tags.length > 500 ? chars.slice(0, 499 - tags.length).join("").trimEnd() + "…" : body) + tags;
}

const artwork = new Map();
function loadImage(src) {
  if (!src || typeof Image !== "function") return null;
  if (!artwork.has(src)) {
    artwork.set(src, new Promise(resolve => {
      const image = new Image();
      if (!("onload" in image)) return resolve(null);
      image.crossOrigin = "anonymous";
      const timer = setTimeout(() => resolve(null), 3500);
      image.onload = image.onerror = () => {
        clearTimeout(timer);
        resolve(image.naturalWidth && image.naturalHeight ? image : null);
      };
      image.src = src;
    }).catch(() => null));
  }
  return artwork.get(src);
}

// Wrap words first, then split oversized words by code point. The smallest fit
// depends on the actual font and script, including for a 600-character memory.
function wrap(ctx, text, width) {
  const lines = [];
  let line = "";
  const fits = s => (ctx.measureText(s)?.width ?? 0) <= width;
  for (const word of text.split(/\s+/)) {
    const next = line ? line + " " + word : word;
    if (fits(next)) { line = next; continue; }
    if (line) lines.push(line);
    line = "";
    for (const char of word) {
      if (line && !fits(line + char)) { lines.push(line); line = ""; }
      line += char;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function landscape(ctx, bottom, depth, night) {
  const y = bottom - depth;
  function ridge(color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, bottom);
    for (const [x, v] of points) ctx.lineTo(x, y + v * depth);
    ctx.lineTo(1080, bottom);
    ctx.fill();
  }
  ctx.fillStyle = night ? "#f3f7fb" : "#ffbb59";
  ctx.beginPath();
  ctx.arc(812, y + depth * .33, depth * .27, 0, Math.PI * 2);
  ctx.fill();
  ridge(night ? "#215177" : "#a7dff6", [[0,.42],[227,.08],[357,.37],[415,.3],[502,.46],[690,.03],[893,.52],[1080,.14]]);
  ridge(night ? "#297fa7" : "#1496D4", [[0,.23],[227,.63],[504,.22],[641,.51],[728,.44],[917,.7],[1080,.4]]);
  ridge(night ? "#183550" : "#e2eef7", [[0,.78],[280,.6],[649,.72],[1080,.52]]);
  ctx.strokeStyle = night ? "#5cc8f2" : "#096799";
  ctx.lineWidth = 5;
  for (const x of [0, 23]) {
    ctx.beginPath();
    ctx.moveTo(712 + x, y + depth * .66);
    ctx.bezierCurveTo(391 + x, y + depth * .8, 836 + x, y + depth * .8, 425 + x, bottom);
    ctx.stroke();
  }
}

const renders = new WeakMap();
export async function renderStoryCardCanvas(canvas, options = {}) {
  if (!canvas) return null;
  const { mode = "shelf", theme, format, profile, resorts = [], customCount = 0,
    featuredResort: resort, featuredStory: story } = options;
  const tall = format !== "feed", night = theme === "night";
  const height = tall ? 1920 : 1350;
  canvas.width = 1080;
  canvas.height = height;
  let ctx;
  try { ctx = canvas.getContext?.("2d"); } catch { return null; }
  if (!ctx || !["fillText", "measureText", "fillRect", "beginPath", "arc", "fill", "moveTo", "lineTo", "bezierCurveTo", "stroke"]
    .every(key => typeof ctx[key] === "function")) return null;

  const token = {};
  renders.set(canvas, token);
  const ink = night ? "#fff" : "#0B1017", blue = night ? "#5CC8F2" : "#096799";
  const muted = night ? "#c5dcea" : "#475B70", strip = tall ? 240 : 158;
  const footer = height - (tall ? 244 : 136);
  const openShelf = mode === "shelf" && !story?.text;
  const depth = tall ? (openShelf ? 632 : 368) : (openShelf ? 340 : 218);
  const end = footer - depth - 24;
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function block(value, y, height, size, weight = 700, color = ink, x = 78, width = 924) {
    const text = clean(value);
    if (!text) return;
    const font = px => weight + " " + px + 'px "Hanken Grotesk", Arial, sans-serif';
    ctx.font = font(size);
    let lines = wrap(ctx, text, width);
    if (lines.length * size * 1.26 > height) {
      let min = 1, max = size;
      while (max - min > 1) {
        const mid = Math.floor((max + min) / 2);
        ctx.font = font(mid);
        if (wrap(ctx, text, width).length * mid * 1.26 <= height) min = mid;
        else max = mid;
      }
      size = min;
      ctx.font = font(size);
      lines = wrap(ctx, text, width);
    }
    ctx.fillStyle = color;
    ctx.textBaseline = "middle";
    lines.forEach((line, i) => ctx.fillText(line, x, y + (i + .5) * size * 1.26, width));
  }

  rect(0, 0, 1080, height, night ? "#0D1E31" : "#F3F7FB");
  rect(0, 0, 1080, strip, "#fff");
  rect(0, strip, 1080, 7, "#1496D4");
  block("POWDER DAY", strip - 88, 52, 30, 800, "#096799", 774, 240);
  landscape(ctx, footer, depth, night);
  rect(0, footer, 1080, height - footer, "#0D1E31");
  block("@loveofpowder", footer + 38, 60, 39, 800, "#fff", 78, 392);
  block("#powdertothepeople", footer + 42, 54, 34, 600, "#5CC8F2", 631, 375);

  const top = strip + (tall ? 75 : 46);
  block(credit(profile) || "Love of Powder community", top, 83, 36, 700, blue);
  const y = top + (tall ? 118 : 92);
  if (mode === "mountain") {
    block(isCustom(resort) ? "CUSTOM MOUNTAIN" : "CLASSIC MOUNTAIN", y, 43, 27, 800, muted);
    block(resort?.name || "Mountain story", y + 53, 178, 99);
    block(place(resort), y + 239, 80, 36, 600, muted);
    rect(78, y + 328, 924, 3, blue);
    block(story?.season || "Trip notes", y + 351, 59, 34, 800, blue);
    block(story?.text || resort?.note || "A mountain to remember.", y + 420, end - y - 420, tall ? 50 : 40, 500);
  } else if (mode === "milestone") {
    const m = training(options);
    block("Avalanche Training", y, 116, 91);
    block(m.stamps + "/5 stamps", y + 135, 157, 121, 800, blue);
    for (let i = 0; i < 5; i++) rect(78 + i * 188, y + 313, 172, 22, i < m.stamps ? blue : night ? "#294562" : "#ccdfe9");
    block(m.stamps === 5 ? "Gate unlocked!" : "Powder Day training log", y + 362, 88, 55);
    const stats = [["RUNS", num(m.runs)], ["BEST SCORE", num(m.score)], ["TOP SPEED", num(m.speed) + " km/h"]];
    stats.forEach(([label, value], i) => {
      block(label, end - 154, 43, 28, 800, muted, 78 + i * 318, 288);
      block(value, end - 100, 90, 60, 800, ink, 78 + i * 318, 288);
    });
  } else {
    block("TROPHY SHELF", y, 46, 30, 800, muted);
    block(plural(resorts.length, "mountain"), y + 61, 147, 116, 800);
    block("Stamped  /  " + plural(customCount, "custom resort") + " added", y + 220, 69, 41, 700, blue);
    resorts.slice(0, 3).forEach((r, i) => {
      const x = 78 + i * 314;
      rect(x, y + 321, 296, 122, night ? "#1d3e5c" : "#dcecf6");
      block(r.name, y + 343, 82, 32, 700, ink, x + 16, 264);
    });
    if (!resorts.length) block("My first stamp is still to come.", y + 320, 110, 46);
    if (story?.text) {
      block([resort?.name, story.season].filter(Boolean).join("  /  "), y + 482, 78, 34, 800, blue);
      const chars = Array.from(story.text);
      block(chars.slice(0, 152).join("") + (chars.length > 152 ? "…" : ""), y + 568, end - y - 568, 46, 500);
    }
  }

  const wordmark = options.wordmarkSrc ?? (!options.brandIconSrc && new URL("../../../assets/brand/wordmark.png", import.meta.url).href);
  const icon = options.brandIconSrc ?? new URL("../../../assets/brand/icon-512.png", import.meta.url).href;
  const logo = await loadImage(wordmark) || await loadImage(icon);
  if (renders.get(canvas) !== token) return null;
  if (logo && ctx.drawImage) {
    const scale = Math.min(547 / logo.naturalWidth, 102 / logo.naturalHeight);
    try {
      ctx.drawImage(logo, 78, strip - 130, logo.naturalWidth * scale, logo.naturalHeight * scale);
      return canvas;
    } catch { /* Fall through to the offline emblem. */ }
  }
  ctx.strokeStyle = "#0B1017";
  ctx.lineWidth = 8;
  ctx.beginPath();
  for (const x of [80, 113]) {
    ctx.moveTo(x, strip - 51);
    ctx.lineTo(x + 32, strip - 105);
    ctx.lineTo(x + 64, strip - 51);
  }
  ctx.stroke();
  block("LOVE OF POWDER", strip - 100, 64, 40, 800, "#0B1017", 206, 490);
  return canvas;
}

async function download(canvas) {
  const url = globalThis.URL;
  let blobUrl;
  if (canvas.toBlob && url?.createObjectURL) {
    const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
    if (blob) blobUrl = url.createObjectURL(blob);
  }
  try {
    const href = blobUrl || canvas.toDataURL?.("image/png");
    if (!href || href === "data:,") throw new Error("PNG unavailable");
    const link = h("a", { href, download: "love-of-powder-card.png" });
    link.click();
  } finally {
    if (blobUrl) setTimeout(() => url.revokeObjectURL?.(blobUrl), 1000);
  }
}

export function createStoryCardStudio({ content, save, initialMode = "shelf", featuredResort, milestone,
  brandIconSrc, wordmarkSrc, onSay } = {}) {
  const canvas = h("canvas.story-card-canvas", { role: "img", "aria-label": "Story card preview" });
  const status = h("p.trophy-status", { role: "status" });
  const fallback = h("textarea", { readonly: true, rows: 5, "aria-label": "Caption to copy" });
  fallback.hidden = true;
  const say = text => { status.textContent = text; onSay?.(text); };
  const field = (title, input) => h("label.trophy-field", null, title, input);
  function select(name, value, choices) {
    const el = h("select", { name, onchange: () => update() },
      choices.map(([id, title]) => h("option", { value: id }, title)));
    el.value = value;
    return el;
  }
  const mode = select("mode", initialMode, [["shelf", "Trophy Shelf"], ["mountain", "Mountain Story"], ["milestone", "Powder Day Milestone"]]);
  const format = select("format", "story", [["story", "Story 9:16 (1080x1920)"], ["feed", "Portrait 4:5 (1080x1350)"]]);
  const theme = select("theme", "bluebird", [["bluebird", "Bluebird Snow"], ["night", "Hokkaido Night"]]);
  const mountain = select("resort", "", []), choose = field("Mountain", mountain);
  const profile = save.getProfile?.() || {};
  const rider = h("input", { name: "name", maxlength: 48, value: profile.name || "", oninput: persist });
  const tag = h("input", { name: "handle", maxlength: 36, value: profile.handle || "", placeholder: "@handle", oninput: persist });
  function persist() {
    save.setProfile?.({ name: rider.value, handle: tag.value });
    update();
  }

  let options, pending, destroyed = false, all = [];
  const exportButton = h("button.trophy-action.primary", { type: "button", onclick: async () => {
    try {
      const ready = await pending;
      if (destroyed || !ready) return;
      await download(ready);
      say("PNG ready. Check your downloads.");
    } catch { say("PNG download unavailable. Try saving the preview image."); }
  } }, "Download PNG Card");
  const copy = h("button.trophy-action", { type: "button", onclick: async () => {
    const caption = buildStoryCardCaption(options);
    try {
      await globalThis.navigator.clipboard.writeText(caption);
      say("Caption copied.");
    } catch {
      fallback.hidden = false;
      fallback.value = caption;
      fallback.focus?.();
      fallback.select?.();
      say("Select and copy the caption below.");
    }
  } }, "Copy @loveofpowder Caption");

  function update(next = {}) {
    if (destroyed) return;
    if (next.mode) mode.value = next.mode;
    if (next.milestone !== undefined) milestone = next.milestone;
    const custom = save.customResorts?.() || [];
    const resorts = [...content.RESORTS, ...custom];
    const stamped = resorts.filter(r => save.hasGlass(r.id));
    const selected = next.featuredResort?.id || mountain.value || featuredResort?.id;
    if (resorts.length !== all.length || resorts.some((r, i) => r !== all[i])) {
      all = resorts;
      mountain.replaceChildren(...all.map(r => h("option", { value: r.id }, r.name)));
    }
    const selectedResort = all.find(r => r.id === selected) || stamped[0] || all[0];
    mountain.value = selectedResort?.id || "";
    choose.hidden = mode.value !== "mountain";
    const memory = r => r && save.getResortStory?.(r.id);
    const feature = mode.value === "shelf" ? stamped.find(r => memory(r)?.text) : selectedResort;
    options = { mode: mode.value, theme: theme.value, format: format.value, resorts: stamped, customCount: custom.length,
      featuredResort: feature, featuredStory: memory(feature), milestone, save, stampCount: save.stampCount?.(),
      profile: { name: rider.value, handle: tag.value }, brandIconSrc, wordmarkSrc };
    fallback.hidden = true;
    status.textContent = "";
    exportButton.disabled = true;
    canvas.setAttribute("aria-label", buildStoryCardCaption(options));
    const job = renderStoryCardCanvas(canvas, options).catch(() => null);
    pending = job;
    job.then(result => {
      if (destroyed || job !== pending) return;
      exportButton.disabled = !result;
      if (!result) say("Card preview unavailable. You can still copy the caption.");
    });
  }
  const el = h("section.story-card-studio", { "aria-label": "Story card studio" },
    h("div.story-card-preview", null, canvas),
    h("div.story-card-controls", null, h("h3", null, "Create Story Card"),
      field("Card", mode), choose, field("Format", format), field("Theme", theme),
      field("Rider name", rider), field("@handle", tag),
      h("p.trophy-note", null, "Check your credit and memory before sharing. Nothing posts automatically."),
      exportButton, copy, status, fallback));
  update();
  return { el, update, destroy() { destroyed = true; renders.delete(canvas); } };
}
