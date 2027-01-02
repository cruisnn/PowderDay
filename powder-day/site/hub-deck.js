// Four clean alpine destinations arranged in an asymmetric bento stage on the right of Home:
// 1. Panoramic 4K Mount Yotei + Blaize Kelly featured Creators hero (with open creator roster callout)
// 2. Trophies (real rendered shot-glass collection)
// 3. Our Story (Marlene Kelly, Est. 2018)
// 4. Contact Us (share footage & pitch a creator section)
import { h, draw } from "../ui/parts/dom.js";

const MARK = "../assets/brand/icon-512.png";
const photo = (src, cls = "portal-scene", alt = "") =>
  h("img", { class: cls, src, alt, width: 720, height: 405, decoding: "async" });
const arrow = () =>
  draw('<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19 19 5M6 5h13v13"/></svg>', "portal-ico");

function creatorsHero() {
  return [
    h("img.snow", {
      src: "site/utsuroi-snow.jpg",
      fetchpriority: "low",
      decoding: "async",
      alt: "Mount Yotei rising over snow-covered Hokkaido"
    }),
    h("span.portal-hero-scrim", { "aria-hidden": "true" }),
    h("span.portal-locale", { "aria-hidden": "true" },
      draw('<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.7"/></svg>'),
      "Mount Yotei, Japan"),
    h("span.portal-hero-dock", null,
      h("span.creator-avatars", { "aria-hidden": "true" },
        h("img.creator-av", { src: "site/clips/blaize-portrait.jpg", alt: "", width: 96, height: 96, decoding: "async" }),
        h("span.creator-av-open", null, "+")),
      h("span.portal-hero-copy", null,
        h("span.portal-eyebrow", null, "Blaize Kelly · Open Roster"),
        h("strong", null, "Creators"),
        h("span.portal-sub", null, "Hokkaido films & open creator spots")),
      arrow())
  ];
}

function trophiesCard() {
  return [
    h("span.portal-art", null,
      h("span.portal-shelf", { "aria-hidden": "true" },
        h("img", { src: "assets/glasses/whistler.webp", alt: "", width: 320, height: 320, decoding: "async" }),
        h("img", { src: "assets/glasses/niseko.webp", alt: "", width: 320, height: 320, decoding: "async" }),
        h("img", { src: "assets/glasses/zermatt.webp", alt: "", width: 320, height: 320, decoding: "async" }))),
    h("span.portal-foot", null,
      h("span.portal-foot-text", null,
        h("strong", null, "Trophies"),
        h("span", null, "29 resorts & passport")),
      arrow())
  ];
}

function storyCard() {
  return [
    h("span.portal-art", null,
      photo("site/clips/pair-wide.jpg"),
      h("span.portal-scrim", { "aria-hidden": "true" }),
      h("span.portal-stamp", { "aria-hidden": "true" },
        h("img", { src: MARK, alt: "", width: 512, height: 512, decoding: "async" }),
        h("b", null, "2018"))),
    h("span.portal-foot", null,
      h("span.portal-foot-text", null,
        h("strong", null, "Our Story"),
        h("span", null, "Founded by Marlene")),
      arrow())
  ];
}

function contactCard() {
  return [
    h("span.portal-art", null,
      photo("site/clips/ig-23k-wide.jpg"),
      h("span.portal-scrim", { "aria-hidden": "true" })),
    h("span.portal-foot", null,
      h("span.portal-foot-text", null,
        h("strong", null, "Contact Us"),
        h("span", null, "Share clips & join")),
      arrow())
  ];
}

const SUB_PORTALS = [
  ["shelf", "Trophies. A shot glass for every mountain you have skied.", trophiesCard],
  ["story", "Our Story. How Marlene Kelly started Love of Powder in 2018.", storyCard],
  ["board", "Contact Us. Share footage or apply for a Creator section.", contactCard]
];

export function mountHubDeck(host) {
  const hero = h("button.portal.portal--creators", {
    type: "button",
    "data-panel": "creators",
    "aria-label": "Creators. Watch Blaize Kelly's Hokkaido films or claim your own section in Love of Powder."
  }, creatorsHero());

  const subRow = h("div.hub-subdeck", null,
    SUB_PORTALS.map(([panel, label, render]) =>
      h("button.portal", {
        type: "button",
        "data-panel": panel,
        class: "portal--" + panel,
        "aria-label": label
      }, render())));

  host.replaceChildren(hero, subRow);
}
