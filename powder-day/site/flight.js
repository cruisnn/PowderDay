import { h } from "../ui/parts/dom.js";
import { clamp, CUES, REEL } from "./sequence.js";

// Four angled 3D depth plates orbiting behind the tilted live action prism.
// Each plate maps to one of the four clean website sections (Creators, Trophies, Our Story, Contact Us).
const PLATES = [
  { photo: "blaize-powder", panel: "creators", label: "Creators", tag: "Blaize Kelly + Open Roster" },
  { photo: "ig-25k-wide", panel: "shelf", label: "Trophies", tag: "29 Resorts + Trip Shelf" },
  { photo: "pair-wide", panel: "story", label: "Our Story", tag: "Est. 2018 · Marlene Kelly" },
  { photo: "ig-23k-wide", panel: "board", label: "Contact Us", tag: "Share Footage & Join" }
];

const DIGITS = "01234567890123456789".split("");

// Build a deterministic rolling odometer counter for one stat value (e.g. "1,000,000+").
function buildOdometer(value) {
  const drums = [];
  let col = 0;
  const parts = [...value].map(ch => {
    if (ch >= "0" && ch <= "9") {
      const target = Number(ch);
      const start = (target + 3 + (col % 4) * 2) % 10;
      const end = 10 + target;
      const strip = h("span.odo-strip", null, DIGITS.map(d => h("span", null, d)));
      const drum = h("span.odo-drum", { "aria-hidden": "true" }, strip);
      drums.push({ strip, drum, start, end, col });
      col++;
      return drum;
    }
    const cls = ch === "+" ? "odo-punct odo-plus" : "odo-punct";
    return h("span", { class: cls, "aria-hidden": "true" }, ch);
  });
  const el = h("div.odo-value", { "aria-label": value }, parts);
  return { el, drums };
}

export function createFlight(host) {
  const stage3d = host.querySelector(".prism-stage");
  const hud = host.querySelector(".hype-hud");
  const ghost = host.querySelector(".bg-word");

  // Live action video inside a bold angled 3D glass-rimmed hero prism.
  const cut = h("video", {
    muted: true, playsinline: true, disablepictureinpicture: true,
    preload: "none", tabindex: "-1", "aria-hidden": "true"
  });
  const prismGlint = h("span.prism-glint", { "aria-hidden": "true" });
  const prismTag = h("span.prism-tag", null, "Live Reels");
  const prismAction = h("span.prism-cta", null, "Explore Creators", h("span", { "aria-hidden": "true" }, "↗"));
  const prism = h("button.hero-prism", {
    type: "button",
    "data-panel": "creators",
    "aria-label": "Explore Creators"
  }, cut, prismGlint, h("span.prism-chrome", null, prismTag, prismAction));

  // Four angled 3D depth plates arranged along a curved alpine arc behind the prism.
  const plates = PLATES.map((item, index) => {
    const src = "site/clips/" + item.photo + ".jpg";
    const img = h("img", { src, alt: "", draggable: "false", decoding: "async" });
    img.decode?.().catch(() => {});
    const el = h("button.arc-plate", {
      type: "button",
      "data-panel": item.panel,
      "data-index": String(index),
      "aria-label": item.label + ". " + item.tag
    },
    img,
    h("span.arc-plate-bar", null,
      h("strong", null, item.label),
      h("span", null, item.tag)));
    stage3d.append(el);
    return { el, index, ...item };
  });
  stage3d.append(prism);

  // Subtle high-altitude snow streaks in 2 parallax depths (faded clean before header dock).
  const streaks = [0, 1].map(i => {
    const el = h("div.snow-streak", { "aria-hidden": "true" });
    el.style.backgroundPosition = `${i * 63}px ${i * 97}px, ${i * 119}px ${i * 41}px`;
    host.insertBefore(el, hud);
    return el;
  });

  // Hype-edit HUD: frosted @loveofpowder pill, rolling multi-column odometers, chapter line, beat bar.
  const pillDot = h("span.pill-dot", { "aria-hidden": "true" });
  const pillText = h("span.pill-text");
  const pill = h("div.hype-pill", null, pillDot, pillText);

  const odoHost = h("div.odo-stack");
  const odometers = CUES.map(cue => {
    const odo = buildOdometer(cue.value);
    odo.el.hidden = true;
    odoHost.append(odo.el);
    return odo;
  });

  const labelEl = h("p.hype-label");
  const subEl = h("p.hype-sub");
  const beatBars = CUES.map(() => h("span.beat-seg", null, h("span.beat-fill")));
  const timeline = h("div.beat-track", { "aria-hidden": "true" }, beatBars);
  hud.replaceChildren(pill, odoHost, labelEl, subEl, timeline);

  let activeIdx = -1;

  // s is seconds since CUT (0..6.17). Every pixel is a pure deterministic function of s.
  function render(s) {
    const p = clamp(s / REEL);
    const enter = 1 - (1 - clamp(s / 0.55)) ** 3;
    const exit = clamp((s - 4.78) / 0.78) ** 2;

    // Active chapter index (0..3) and local chapter clock.
    let idx = 0;
    for (let i = CUES.length - 1; i >= 0; i--) {
      if (s >= CUES[i].at) { idx = i; break; }
    }
    const cue = CUES[idx];
    const nextAt = CUES[idx + 1]?.at ?? 4.9;
    const localT = Math.max(0, s - cue.at);
    const segP = clamp(localT / Math.max(0.2, nextAt - cue.at));

    // Crisp impact micro-punch right when the odometer locks in (~0.48s into each beat).
    const lockT = clamp((localT - 0.44) / 0.34);
    const impact = localT >= 0.44 && localT <= 0.78 ? Math.sin(lockT * Math.PI) : 0;

    // 3D camera sweep: oblique orbital bank that shifts perspective across all 4 chapters.
    const camYaw = -10 + Math.sin(p * Math.PI * 1.65) * 8 + idx * 2.2 - exit * 26;
    const camPitch = 3.5 - p * 5.2 + impact * 1.2 + exit * 9;
    const camZ = -90 + enter * 90 + impact * 28 + exit * 340;
    const camX = -exit * 28;
    stage3d.style.transform = `translate3d(${camX.toFixed(2)}cqw,${(-exit * 6).toFixed(2)}cqh,${camZ.toFixed(1)}px) rotateY(${camYaw.toFixed(2)}deg) rotateX(${camPitch.toFixed(2)}deg)`;
    stage3d.style.opacity = String(clamp(enter * 1.3) * (1 - clamp((exit - 0.35) / 0.65)));

    // Giant ghost architectural backdrop lettering drifting in deep Z parallax.
    if (ghost) {
      ghost.style.transform = `translate3d(${(8 - p * 22).toFixed(2)}cqw,-50%,0)`;
      ghost.style.opacity = String((0.08 + 0.04 * impact) * (1 - exit));
    }

    // Tilted 3D live action prism slab (swings gracefully across the right-center focal lane).
    const prismYaw = -16 + Math.sin(s * 0.95) * 6 - impact * 2.5;
    const prismRoll = -1.8 + Math.cos(s * 0.75) * 1.6;
    const prismScale = 0.92 + enter * 0.08 + impact * 0.032 + exit * 0.16;
    prism.style.transform = `translate3d(0,0,${(45 + impact * 34).toFixed(1)}px) rotateY(${prismYaw.toFixed(2)}deg) rotateZ(${prismRoll.toFixed(2)}deg) scale(${prismScale.toFixed(4)})`;
    prism.inert = exit > 0.25;
    // Sweep specular frost glint across the prism on every chapter beat.
    prismGlint.style.transform = `translate3d(${(-120 + clamp(localT / 0.72) * 260).toFixed(1)}%,0,0) skewX(-22deg)`;
    prismGlint.style.opacity = String(clamp(1 - Math.abs(localT - 0.32) / 0.36) * 0.55);

    // Curved 3D carousel arc of 4 real alpine photo plates orbiting strictly on the right behind the prism.
    const orbit = clamp((s - 0.15) / 4.55) * 3;
    for (const plate of plates) {
      const rel = plate.index - orbit;
      const absRel = Math.abs(rel);
      const visible = absRel < 1.65 && exit < 0.92;
      plate.el.hidden = !visible;
      if (!visible) continue;
      const x = rel * 11 + (rel >= 0 ? 5 : -8);
      const y = rel * 16;
      const z = -160 - absRel * 160 + (absRel < 0.5 ? 55 : 0);
      const ry = -16 - rel * 14;
      const rz = rel * 3;
      const alpha = clamp(1 - (absRel - 0.55) / 1.1) * (1 - exit);
      plate.el.style.opacity = alpha.toFixed(3);
      plate.el.style.transform = `translate3d(${x.toFixed(2)}cqw,${y.toFixed(2)}cqh,${z.toFixed(1)}px) rotateY(${ry.toFixed(2)}deg) rotateZ(${rz.toFixed(2)}deg) scale(${(0.92 - absRel * 0.1).toFixed(3)})`;
      plate.el.classList.toggle("is-focus", plate.index === idx);
      plate.el.inert = alpha < 0.35 || exit > 0.25;
    }

    // Parallax frost streaks fade out completely BEFORE the header drops at 9.05s (s = 5.80).
    const streakFade = clamp(s / 0.4) * (1 - clamp((s - 4.75) / 0.55));
    streaks.forEach((el, i) => {
      const u = (s * (0.48 + i * 0.18) + i * 0.45 + 10) % 1;
      el.style.opacity = (Math.sin(Math.PI * u) * 0.55 * streakFade).toFixed(3);
      el.style.transform = `translate3d(${(-12 + u * 24).toFixed(1)}px,${(-8 + u * 16).toFixed(1)}px,0) scale(${(1 + 1.6 * u * u).toFixed(3)})`;
    });

    // Hype HUD visibility & chapter content swap.
    const hudAlpha = clamp((s - 0.12) / 0.24) * (1 - clamp((s - 4.72) / 0.42));
    hud.style.opacity = hudAlpha.toFixed(3);
    hud.style.transform = `translate3d(0,${(exit * -24).toFixed(1)}px,0)`;

    if (idx !== activeIdx) {
      activeIdx = idx;
      pillText.textContent = cue.pill;
      labelEl.textContent = cue.label;
      subEl.textContent = cue.sub;
      prism.dataset.panel = cue.panel;
      prism.setAttribute("aria-label", cue.cta);
      prismAction.firstChild.textContent = cue.cta;
      odometers.forEach((o, i) => { o.el.hidden = i !== idx; });
    }

    // Drive the active rolling multi-column odometer deterministically from localT.
    const activeOdo = odometers[idx];
    const pop = clamp(localT / 0.2);
    const lockGlow = impact;
    activeOdo.el.style.transform = `translate3d(0,${((1 - pop) ** 3 * 28).toFixed(1)}px,0) scale(${(0.92 + pop * 0.08 + lockGlow * 0.045).toFixed(4)})`;
    activeOdo.el.classList.toggle("is-locked", localT >= 0.46);
    for (const d of activeOdo.drums) {
      const dp = clamp((localT - d.col * 0.026) / 0.44);
      const eased = 1 - (1 - dp) ** 4;
      const pos = d.start + (d.end - d.start) * eased;
      const vel = dp > 0 && dp < 0.99 ? 4 * (1 - dp) ** 3 : 0;
      d.strip.style.transform = `translate3d(0,${(-pos).toFixed(4)}em,0) scaleY(${(1 + vel * 0.07).toFixed(3)})`;
    }

    const slideY = ((1 - pop) ** 3 * 22).toFixed(1);
    pill.style.transform = `translate3d(0,${(-Number(slideY) * 0.5).toFixed(1)}px,0)`;
    labelEl.style.transform = `translate3d(0,${slideY}px,0)`;
    subEl.style.transform = `translate3d(0,${(Number(slideY) * 1.15).toFixed(1)}px,0)`;

    beatBars.forEach((seg, i) => {
      const fill = seg.firstChild;
      const w = i < idx ? 1 : i === idx ? segP : 0;
      fill.style.transform = `scaleX(${w.toFixed(4)})`;
    });
  }

  return { render, cut };
}
