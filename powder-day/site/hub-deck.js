import { h, draw } from "../ui/parts/dom.js";

const photo = src => h("img", { src, alt: "", decoding: "async", draggable: "false" });
const arrow = () => draw('<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 16 16 4M5 4h11v11"/></svg>');

// The seal surrounds the original mountain artwork. The lettering follows the rim.
function square() {
  return h("span.seal", null,
    draw(`<svg viewBox="0 0 120 120" fill="currentColor">
      <defs><path id="rim" d="M 10 60 A 50 50 0 1 1 110 60"/><path id="base" d="M 6 60 A 54 54 0 0 0 114 60"/></defs>
      <circle cx="60" cy="60" r="59" stroke="currentColor" stroke-width="1.4" fill="none"/>
      <text><textPath href="#rim" startOffset="50%">LOVE OF POWDER</textPath></text>
      <text><textPath href="#base" startOffset="50%">EST. 2018</textPath></text>
      <circle cx="10" cy="65" r="2.4"/><circle cx="110" cy="65" r="2.4"/>
    </svg>`), photo("../assets/brand/icon-512.png"));
}

const cards = [
  ["community", "Town Square", square],
  ["lodge", "Films", () => photo("site/clips/turn-wide.jpg")],
  ["shelf", "Trophies", () => h("span.glasses", null,
    ["whistler", "niseko", "zermatt"].map(id => photo("assets/glasses/" + id + ".webp")))],
  ["story", "Our Story", () => photo("site/clips/pair-wide.jpg")],
  ["merch", "Merch", () => h("span.label", null, photo("../assets/brand/wordmark.svg"))]
];

export function mountHubDeck(host) {
  host.replaceChildren(...cards.map(([panel, title, art]) =>
    h("button.portal", { type: "button", "data-panel": panel, class: "portal--" + panel },
      h("span.portal-art", { "aria-hidden": "true" }, art()),
      h("span.portal-words", null, title, arrow()))));
}
