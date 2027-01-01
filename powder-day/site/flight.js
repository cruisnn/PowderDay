import { h, draw } from "../ui/parts/dom.js";
import { SOCIAL_PROOF } from "../../shared/content.js";
import { clamp, CUES, ease } from "./sequence.js";

const heart = () => draw('<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 22C10 20 1 14 1 7.7a6 6 0 0 1 11-3.3A6 6 0 0 1 23 7.7C23 14 14 20 12 22Z"/></svg>');
const icon = path => draw(`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-width="2"><path d="${path}"/></svg>`);
const video = poster => h("video", { muted: true, playsinline: true, disablepictureinpicture: true,
  preload: "none", poster: "site/clips/" + poster + ".jpg", tabindex: "-1" });

// Chrome can lock the entire 3D scene to 30 Hz with three composited video
// surfaces. Copy only newly decoded side frames, leaving the camera at display
// refresh rate. Keep the native poster/video until a frame has been painted.
function presentLane(el, film) {
  if (!film.requestVideoFrameCallback) return;
  const canvas = h("canvas", { width: 288, height: 512 });
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) return;
  function paint() {
    if (film.readyState < 2) return;
    ctx.drawImage(film, 0, 0);
    if (!canvas.parentElement) el.append(canvas);
  }
  function nextFrame() {
    paint();
    film.requestVideoFrameCallback(nextFrame);
  }
  film.addEventListener("seeked", paint);
  film.requestVideoFrameCallback(nextFrame);
}

export function createFlight(host) {
  const space = host.querySelector(".space"), reactions = host.querySelector(".reactions");
  const cut = video("ig-lop2"), label = h("span"), stat = h("strong"), metric = h("small");
  const engagement = h("div.engagement", null,
    h("div", null, heart(), stat, metric),
    h("div", null, icon("M20 17a10 10 0 1 0-4 3.2L22 22Z"),
      h("strong", null, SOCIAL_PROOF.replyThreads.split(" of ")[1]), h("small", null, "Film threads")),
    icon("M2 4h20L14 22l-3-10ZM11 12 22 4"));
  const credit = h("div.credit", null, h("strong", null, "@loveofpowder"), label);
  const main = h("div.feature", null, cut, credit, engagement);
  const sides = [-1, 1].map(side => {
    const lane = side < 0 ? "left" : "right";
    const film = video(side < 0 ? "ig-23k" : "reel-tour");
    const el = h("div.floating.floating--" + lane, null, film);
    space.append(el);
    presentLane(el, film);
    return { el, side, film, src: `site/side-${lane}.mp4` };
  });
  space.append(main);
  const caption = h("small"), number = h("strong"), message = h("span");
  const proof = h("div.proof", null, caption, number);
  const comment = h("div.comment", null, heart(), h("div", null, h("small", null, "@community"), message));
  const hearts = Array.from({ length: 32 }, (_, i) => {
    const el = heart();
    const x = ((i * 37) % 100) / 100;
    el.style.left = (i % 3 ? 69 + x * 29 : 2 + x * 25) + "%";
    el.style.setProperty("--edge-x", (i % 2 ? 87 + x * 11 : x * 10) + "%");
    el.style.width = (14 + i * 7 % 28) + "px";
    el.style.color = ["#ff2e63", "#ff5c8a", "#ff1744"][i % 3];
    reactions.append(el);
    return el;
  });
  reactions.append(proof, comment);
  const rush = h("div.rush");
  host.append(rush);
  const flakes = Array.from({ length: 28 }, (_, i) => {
    const el = h("i.flake");
    el.style.left = (i * 37 % 101) + "%";
    el.style.width = 2 + i % 4 + "px";
    el.style.zIndex = i % 2 ? 3 : 0;
    space.append(el);
    return el;
  });

  let lastCue, lastClip;
  function render({ s, reel, clip, dive }) {
    const snow = ease(s, 2.95, 3.85) * (1 - ease(s, 11, 11.45));
    for (const [i, el] of flakes.entries()) {
      if (el.hidden !== !snow) el.hidden = !snow;
      if (!snow) continue;
      const u = (s * (0.17 + i % 4 * 0.067) + i * 0.618) % 1;
      el.style.opacity = snow * Math.sin(Math.PI * u) * (i % 2 ? 0.88 : 0.55);
      el.style.transform = `translate3d(${4 * Math.sin(i + u * 5)}cqw,${145 * u - 22}cqh,${i % 2 ? 95 : -270}px)`;
    }
    rush.style.opacity = dive * 0.85;
    const enter = ease(reel, 0, 1.22), leave = ease(s, 11.4, 12.05);
    const hidden = !enter || leave === 1;
    if (main.hidden !== hidden) {
      reactions.hidden = main.hidden = hidden;
      for (const { el } of sides) el.hidden = hidden;
    }
    if (hidden) return;
    if (lastClip !== clip) {
      label.textContent = clip.label;
      stat.textContent = clip.views || SOCIAL_PROOF.followers;
      metric.textContent = clip.views ? "Views" : "Followers";
      lastClip = clip;
    }
    // Move the lower centre of the snow bridge onto the optical axis.
    const bank = Math.sin(reel * 1.25) * (1 - dive);
    const z = -970 * (1 - enter) + 42 * Math.sin(reel * 0.36) + 760 * dive + 155 * leave;
    credit.style.opacity = engagement.style.opacity = 1 - ease(dive, 0.2, 0.67);
    main.style.opacity = ease(reel, 0, 0.48) * (1 - leave);
    main.style.transform = `translate3d(calc(-50% + ${43 * (1 - ease(reel, 0.63, 1.5)) - 58 * leave + 1.4 * bank}cqw + ${7 * dive}%),${-50 - 12 * dive}%,${z}px) rotateY(${-15 * (1 - enter) + bank * 5 + 13 * leave}deg) rotateX(${2 * Math.cos(reel) - 7 * dive}deg)`;
    for (const { side, el } of sides) {
      // Reset each pass while transparent. Perspective carries the last arc off screen.
      const u = ((reel + (side < 0 ? 0 : 0.86)) / 3.12) % 1;
      const depth = -1100 + 1580 * ease(u, 0, 1);
      const arc = 1.48 - 0.53 * Math.sin(u * Math.PI);
      el.style.opacity = enter * ease(u, 0, 0.22) * (1 - ease(u, 0.72, 1)) * (1 - ease(reel, 7.96, 8.7));
      el.style.transform = `translate3d(calc(-50% + ${side * arc} * var(--orbit)),calc(-50% + ${side * Math.cos(u * Math.PI)} * var(--rise)),${depth}px) rotateY(${side * (-20 + u * 12)}deg) rotateZ(${side * (4 - 7 * u)}deg)`;
    }
    reactions.style.opacity = ease(reel, 1.11, 1.42) * (1 - ease(reel, 7.95, 8.42)) * (1 - dive);
    const cue = CUES.findLast(c => c.at <= reel);
    if (cue !== lastCue) {
      caption.textContent = cue.caption;
      number.textContent = cue.number;
      message.textContent = CUES.findLast(c => c.at <= reel && c.message).message;
      lastCue = cue;
    }
    const pop = clamp((reel - cue.at) / 0.19);
    proof.style.transform = `translate3d(0,${(1 - pop) ** 3 * 40}px,0) scale(${0.88 + pop * 0.12})`;
    proof.style.opacity = clamp(pop * 2);
    comment.style.transform = cue.message ? `translate3d(0,${(1 - pop) ** 3 * 46}px,0)` : "none";
    comment.style.opacity = cue.message ? clamp(pop * 2) : 1;
    hearts.forEach((el, i) => {
      const u = (reel * (0.34 + i % 5 * 0.045) + i * 0.618) % 1;
      el.style.opacity = clamp(u * 6) * clamp((1 - u) * 4);
      el.style.transform = `translate3d(${Math.sin(8 * u + i) * 1.9}cqmin,${-115 * u}cqh,0) rotate(${Math.sin(i + 5 * u) * 25}deg) scale(${0.5 + u})`;
    });
  }
  return { render, tracks: [{ film: cut, src: "site/community-cut.mp4" }, ...sides] };
}
