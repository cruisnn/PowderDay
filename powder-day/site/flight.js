import { h, draw } from "../ui/parts/dom.js";
import { clamp, CUES } from "./sequence.js";

// The side planes pass at different depths. Each opens the same section as its home card.
const planes = [
  [-1, 0.25, "ig-23k", "story", "Our Story"],
  [ 1, 0.68, "reel-tour", "community", "Community"],
  [-1, 1.94, "ig-lop2", "lodge", "Films"],
  [ 1, 2.37, "ig-25k", "shelf", "Trophies"],
  [-1, 3.63, "ig-16k", "merch", "Merch"],
  [ 1, 4.06, "reel-laugh", "board", "Contact Us"]
];
const heart = () => draw('<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 22C10 20 1 14 1 7.7a6 6 0 0 1 11-3.3A6 6 0 0 1 23 7.7C23 14 14 20 12 22Z"/></svg>');
const link = title => h("span.destination", null, title, h("span", { "aria-hidden": "true" }, "↗"));

export function createFlight(host) {
  const space = host.querySelector(".space"), reactions = host.querySelector(".reactions");
  const cut = h("video", { muted: true, playsinline: true, disablepictureinpicture: true,
    preload: "none", tabindex: "-1", "aria-hidden": "true" });
  const main = h("button.feature", { type: "button", "data-panel": "lodge", "aria-label": "Watch films" },
    cut, link("Watch films"));
  const sides = planes.map(([side, pass, photo, panel, label]) => {
    const el = h("button.floating", { type: "button", "data-panel": panel },
      h("img", { src: "site/clips/" + photo + ".jpg", alt: "", draggable: "false" }), link(label));
    space.append(el);
    return { el, pass, side };
  });
  space.append(main);
  const proof = h("div.proof", null, h("small"), h("strong"));
  const comment = h("div.comment", null, heart(), h("span"));
  const hearts = Array.from({ length: 32 }, (_, i) => {
    const el = heart();
    const x = ((i * 37) % 100) / 100;
    el.style.left = (i % 3 ? 69 + x * 29 : 2 + x * 25) + "%";
    el.style.width = (14 + i * 7 % 28) + "px";
    el.style.color = ["#ff2e63", "#ff5c8a", "#ff1744"][i % 3];
    reactions.append(el);
    return el;
  });
  reactions.append(proof, comment);
  let lastCue;
  function render(s) {
    const distance = s / 5.1;
    reactions.style.opacity = clamp((s - 0.27) / 0.22) * clamp((4.86 - s) / 0.20);
    main.style.transform = `translate3d(-50%,-50%,${-130 + 230 * distance}px) rotateY(${6 - 12 * distance}deg) rotateZ(${-2 + 4 * distance}deg)`;
    for (const { side, pass, el } of sides) {
      const age = s - pass;
      const alpha = clamp((age + 1.75) * 1.6) * clamp((1.55 - age) * 2);
      el.hidden = alpha === 0;
      if (el.hidden) continue;
      el.inert = alpha < 0.38;
      el.style.opacity = alpha;
      el.style.transform = `translate3d(calc(-50% + ${side} * var(--orbit)),${-50 + side * (7 - age * 11)}%,${age * 470}px) rotateY(${side * -24}deg) rotateZ(${side * 5}deg)`;
    }
    const cue = CUES.findLast(c => c.at <= s);
    if (cue !== lastCue) {
      proof.firstChild.textContent = cue.caption;
      proof.lastChild.textContent = cue.number;
      comment.lastChild.textContent = CUES.findLast(c => c.at <= s && c.message).message;
      lastCue = cue;
    }
    const pop = clamp((s - cue.at) / 0.19);
    proof.style.transform = `translate3d(0,${(1 - pop) ** 3 * 40}px,0) scale(${0.88 + pop * 0.12})`;
    proof.style.opacity = clamp(pop * 2);
    if (cue.message) {
      comment.style.transform = `translate3d(0,${(1 - pop) ** 3 * 46}px,0) scale(${1 + Math.sin(pop * Math.PI) * 0.06})`;
      comment.style.opacity = clamp(pop * 2);
    } else {
      comment.style.transform = "none";
      comment.style.opacity = 1;
    }
    // Time determines every position, including when a visitor scrolls backwards.
    hearts.forEach((el, i) => {
      const u = (s * (0.34 + i % 5 * 0.045) + i * 0.618) % 1;
      el.style.opacity = clamp(u * 6) * clamp((1 - u) * 4);
      el.style.transform = `translate3d(${Math.sin(8 * u + i) * 26}px,${-115 * u}cqh,0) rotate(${Math.sin(i + 5 * u) * 25}deg) scale(${0.5 + u})`;
    });
  }
  return { render, cut };
}
