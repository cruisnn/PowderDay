// Creators hub: Blaize Kelly's dedicated filmmaker showcase plus an open invitation
// for more ski and snowboard creators to claim their own section in Love of Powder.
import { h, num } from "../ui/parts/dom.js";
import { symbol } from "../ui/parts/symbols.js";
import { closeButton, firstHeading } from "../ui/parts/sheet.js";
import { FILM_FILTERS, thumb } from "../ui/views/films.js";

const spoken = (len) => {
  const p = len.split(":").map(Number);
  return p[0] + (p[0] === 1 ? " minute " : " minutes ") + (p[1] ? p[1] + " seconds" : "");
};

export function creatorsPanel(ctx, { filmId, focusOpen } = {}) {
  const { content } = ctx;
  const view = { label: "Creators" };
  const all = content.FILMS.map((f) => ({ ...f }));
  let filter = "all";
  let now = all.find((f) => f.id === filmId) || all[0];
  let list = all;

  // Accessible status live region inside the dialog so screen readers hear updates while modal is open.
  const live = h("p.lop-sr", { role: "status" });
  const announce = (msg) => {
    live.textContent = msg;
    ctx.say?.(msg);
  };

  // ---------- Blaize Kelly interactive film theatre ----------
  const screen = h("div.cr-screen");
  const bill = h("div.cr-bill");
  const reel = h("article.cr-theatre", null, screen, bill);

  const play = () => {
    const f = now;
    const frame = h("iframe", {
      src: f.embed,
      title: f.title + ". " + f.credit,
      allow: "autoplay; encrypted-media; picture-in-picture; fullscreen",
      allowfullscreen: true,
      referrerpolicy: "strict-origin-when-cross-origin"
    });
    screen.replaceChildren(frame);
    frame.focus();
  };

  const deck = h("div.cr-deck", { role: "group", "aria-label": "Pick a film by Blaize Kelly" });

  const pinUp = (f, quiet) => {
    now = f;
    screen.replaceChildren(
      h("span.cr-screen-blank", { "aria-hidden": "true" }, symbol("play")),
      thumb(f, "cr-screen-img"),
      h("button.cr-play", {
        type: "button",
        "aria-label": "Play " + f.title + ", " + spoken(f.length),
        onclick: play
      },
      h("span.cr-play-ring", null, symbol("play")),
      h("span.cr-play-label", null, "Play Film")));

    bill.replaceChildren(
      h("span.cr-badge", null, "Featured Film"),
      h("h4.cr-film-title", null, f.title),
      h("dl.cr-facts", null,
        h("div", null, h("dt", null, "Length"), h("dd.lop-num", null, f.length)),
        h("div", null, h("dt", null, "Location"), h("dd", null, f.where))),
      h("p.cr-credit", null, f.credit),
      h("div.cr-film-actions", null,
        h("a.cr-yt-link", {
          href: f.url,
          target: "_blank",
          rel: "noopener noreferrer"
        }, "Watch on YouTube", symbol("out"), h("span.lop-sr", null, " (opens in a new tab)"))));

    if (!quiet) {
      announce(f.title + ". " + f.credit + ", " + f.where + ".");
    }
    for (const c of deck.children) {
      const on = c.dataset.film === f.id;
      c.classList.toggle("is-up", on);
      c.setAttribute("aria-pressed", String(on));
    }
  };

  const deal = () => {
    const entry = FILM_FILTERS.find(([id]) => id === filter) || FILM_FILTERS[0];
    list = all.filter(entry[2]);
    deck.replaceChildren(...list.map((f) => h("button.cr-card", {
      type: "button",
      "data-film": f.id,
      "aria-pressed": "false",
      "aria-label": f.title + ", " + spoken(f.length) + ", " + f.where + ". " + f.credit,
      onclick: () => { if (f !== now || screen.querySelector?.("iframe")) pinUp(f); }
    },
    h("span.cr-card-pic", null,
      thumb(f, ""),
      h("span.cr-card-len.lop-num", null, f.length)),
    h("span.cr-card-body", null,
      h("span.cr-card-title", null, f.title),
      h("span.cr-card-where", null, f.where)))));
  };

  deck.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step && e.key !== "Home" && e.key !== "End") return;
    const cards = [...deck.children];
    const at = cards.indexOf(document.activeElement);
    e.preventDefault();
    const to = cards[e.key === "Home" ? 0 : e.key === "End" ? cards.length - 1 : (at + step + cards.length) % cards.length];
    if (to) {
      to.focus();
      to.scrollIntoView?.({ block: "nearest", inline: "center" });
    }
  });

  const tabs = h("div.cr-filters", { role: "group", "aria-label": "Filter Blaize Kelly films" },
    FILM_FILTERS.map(([k, name, match]) => {
      const n = all.filter(match).length;
      return n ? h("button.cr-filter", {
        type: "button",
        "data-kind": k,
        "aria-pressed": String(k === filter),
        onclick: () => {
          filter = k;
          for (const t of tabs.children) t.setAttribute("aria-pressed", String(t.dataset.kind === k));
          deal();
          if (!list.includes(now)) pinUp(list[0], true);
          else pinUp(now, true);
          announce(name + ". " + n + (n === 1 ? " film." : " films."));
        }
      }, h("span", null, name), h("span.cr-filter-count.lop-num", null, num(n))) : null;
    }));

  deal();
  pinUp(now, true);

  // ---------- Jump helpers for roster strip ----------
  const blaizeHeading = h("h3.cr-sec-title", { id: "cr-blaize-head", tabindex: "-1" }, "Blaize Kelly");
  const openCallHeading = h("h3.cr-open-title", { id: "cr-open-head", tabindex: "-1" }, "Want your own section in Love of Powder?");

  const jumpTo = (el) => () => {
    el.scrollIntoView?.({ behavior: ctx.calm?.() ? "auto" : "smooth", block: "start" });
    el.focus?.({ preventScroll: true });
  };

  const openContact = () => {
    view.close?.(true, "switch");
    ctx.open("board");
  };

  const { youtube, linktree, instagram } = content.LINKS;

  // ---------- Creator roster switcher strip ----------
  const roster = h("div.cr-roster", { role: "navigation", "aria-label": "Creator roster" },
    h("button.cr-roster-pill.is-active", { type: "button", onclick: jumpTo(blaizeHeading) },
      h("img.cr-roster-av", { src: "site/clips/blaize-portrait.jpg", alt: "", width: 88, height: 88, decoding: "async" }),
      h("span.cr-roster-meta", null,
        h("span.cr-roster-tag", null, "Featured Creator"),
        h("strong", null, "Blaize Kelly"),
        h("span.cr-roster-loc", null, "Hokkaido, Japan · 8 Films"))),
    h("button.cr-roster-pill.cr-roster-open", { type: "button", onclick: jumpTo(openCallHeading) },
      h("span.cr-roster-plus", { "aria-hidden": "true" }, "+"),
      h("span.cr-roster-meta", null,
        h("span.cr-roster-tag", null, "Open Roster"),
        h("strong", null, "Your Section Next"),
        h("span.cr-roster-loc", null, "Looking for ski & snowboard creators"))));

  // ---------- Blaize Kelly dedicated section ----------
  const blaizeSection = h("section.cr-creator", { id: "cr-blaize", "aria-labelledby": "cr-blaize-head" },
    h("div.cr-profile", null,
      h("div.cr-profile-media", null,
        h("img.cr-profile-action", {
          src: "site/clips/blaize-powder.jpg",
          alt: "Blaize Kelly skiing through deep Hokkaido powder snow",
          width: 1280,
          height: 720,
          decoding: "async"
        }),
        h("img.cr-profile-face", {
          src: "site/clips/blaize-portrait.jpg",
          alt: "Blaize Kelly smiling in frosted gear in Hokkaido",
          width: 640,
          height: 640,
          decoding: "async"
        })),
      h("div.cr-profile-info", null,
        h("p.cr-kicker", null, "Dedicated Creator Section · Hokkaido, Japan"),
        blaizeHeading,
        h("p.cr-bio", null, "Five winters chasing deep Hokkaido storms, birch tree runs in Rusutsu, and cold skin tracks up Mount Yotei. Blaize Kelly brings original long-form mountain filmmaking to Love of Powder, starting with UTSUROI."),
        h("div.cr-links", null,
          h("a.cr-ext.cr-ext--yt", { href: youtube.url, target: "_blank", rel: "noopener noreferrer" },
            "YouTube " + youtube.handle, symbol("out"), h("span.lop-sr", null, " (opens in a new tab)")),
          h("a.cr-ext", { href: linktree.url, target: "_blank", rel: "noopener noreferrer" },
            "Linktree · " + linktree.handle, symbol("out"), h("span.lop-sr", null, " (opens in a new tab)"))))),
    reel,
    h("div.cr-library", null,
      h("div.cr-library-head", null,
        h("h4.cr-library-title", null, "All Films by Blaize Kelly"),
        tabs),
      deck));

  // ---------- Open creator invitation section ----------
  const openSection = h("section.cr-open-call", { id: "cr-open-call", "aria-labelledby": "cr-open-head" },
    h("div.cr-open-top", null,
      h("p.cr-kicker.cr-kicker--blue", null, "We Are Looking For More Creators"),
      openCallHeading,
      h("p.cr-open-lead", null, "Love of Powder started in 2018 to put the people behind the footage first. We are opening dedicated creator sections for skiers, snowboarders, filmmakers and snow photographers around the world, right alongside Blaize.")),
    h("ul.cr-pillars", { role: "list" },
      h("li.cr-pillar", null,
        h("strong", null, "Your Own Dedicated Section"),
        h("p", null, "Host your films, reels, mountain notes and direct links to your YouTube, Instagram or portfolio in one clean space.")),
      h("li.cr-pillar", null,
        h("strong", null, content.CREDIT.headline),
        h("p", null, "Permission is always asked first, every skier and filmer is named, and no logo ever goes over your shot.")),
      h("li.cr-pillar", null,
        h("strong", null, "21,000+ Powder Lovers"),
        h("p", null, "Reach a global snow community built around real turns, real places and genuine winter stories."))),
    h("div.cr-open-actions", null,
      h("button.cr-cta-primary", { type: "button", onclick: openContact }, "Pitch Your Creator Section"),
      h("a.cr-cta-secondary", {
        href: instagram.url,
        target: "_blank",
        rel: "noopener noreferrer"
      }, "Message " + instagram.handle, symbol("out"), h("span.lop-sr", null, " (opens in a new tab)"))));

  view.el = h("div.creators-page", null,
    live,
    h("header.panel-top.cr-top", null,
      h("div.cr-top-copy", null,
        firstHeading("h2", "lop-title", "Creators"),
        h("p.cr-top-sub", null, "Dedicated sections for the skiers, riders and filmmakers bringing powder to the people.")),
      closeButton(() => view.close())),
    roster,
    blaizeSection,
    openSection);

  if (focusOpen) {
    queueMicrotask(() => jumpTo(openCallHeading)());
  }

  return view;
}
