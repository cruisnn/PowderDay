// The hub: six tactile cards on Mount Yotei, one for each part of Love of Powder.
// Uses real photography from @loveofpowder & Hokkaido snow moments, real rendered shot-glass artwork, and Mum's untouched brand mark.
import { h, draw } from "../ui/parts/dom.js";

const MARK = "../assets/brand/icon-512.png";
const WORDMARK = "../assets/brand/wordmark.svg";
const photo = (src, alt = "") => h("img.portal-scene", { src, alt, width: 720, height: 405, decoding: "async" });
const icon = (d, size = 20) => draw(`<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`, "portal-ico");

function townSquare() {
  return [
    photo("site/clips/reel-tour-wide.jpg"),
    h("span.portal-scrim", { "aria-hidden": "true" }),
    h("span.portal-pill", { "aria-hidden": "true" },
      icon('<path d="M20.5 11.7a8.3 8.3 0 0 1-12 7.4L3.6 20.4l1.4-4.7a8.3 8.3 0 1 1 15.5-4Z"/>', 16),
      "Town Square")
  ];
}

function films() {
  return [
    photo("site/clips/turn-wide.jpg"),
    h("span.portal-scrim", { "aria-hidden": "true" }),
    h("span.portal-play", { "aria-hidden": "true" },
      draw('<svg viewBox="0 0 24 24" width="24" height="24"><path fill="currentColor" d="M8.5 5.5v13l10.5-6.5L8.5 5.5Z"/></svg>'))
  ];
}

function trophies() {
  return [
    h("span.portal-shelf", { "aria-hidden": "true" },
      h("img", { src: "assets/glasses/whistler.webp", alt: "", width: 320, height: 320, decoding: "async" }),
      h("img", { src: "assets/glasses/niseko.webp", alt: "", width: 320, height: 320, decoding: "async" }),
      h("img", { src: "assets/glasses/zermatt.webp", alt: "", width: 320, height: 320, decoding: "async" }))
  ];
}

function ourStory() {
  return [
    photo("site/clips/pair-wide.jpg"),
    h("span.portal-scrim", { "aria-hidden": "true" }),
    h("span.portal-stamp", { "aria-hidden": "true" },
      h("img", { src: MARK, alt: "", width: 512, height: 512, decoding: "async" }),
      h("b", null, "2018"))
  ];
}

function merch() {
  return [
    h("span.portal-brand", { "aria-hidden": "true" },
      h("img", { src: WORDMARK, alt: "", width: 1988, height: 361, decoding: "async" }))
  ];
}

function contact() {
  return [
    photo("site/clips/ig-23k-wide.jpg"),
    h("span.portal-scrim", { "aria-hidden": "true" }),
    h("span.portal-pill", { "aria-hidden": "true" },
      icon('<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M4 7l8 6 8-6"/>', 16),
      "Say hello")
  ];
}

// Where each card goes, in the order of the site menu.
const PORTALS = [
  ["community", "Community", "Meet other skiers in the Town Square", townSquare],
  ["lodge", "Films", "Hokkaido winters by Blaize Kelly", films],
  ["shelf", "Trophies", "A shot glass for every mountain", trophies],
  ["story", "Our Story", "How Marlene started it in 2018", ourStory],
  ["merch", "Merch", "Coming soon", merch],
  ["board", "Contact Us", "Say hello or share a clip", contact]
];

export function mountHubDeck(host) {
  host.replaceChildren(...PORTALS.map(([panel, title, line, art]) =>
    h("button.portal", { type: "button", "data-panel": panel, class: "portal--" + panel, "aria-label": title + ". " + line },
      h("span.portal-art", null, art()),
      h("span.portal-words", null, h("strong", null, title), icon('<path d="M5 19 19 5M6 5h13v13"/>', 17)))));
}
