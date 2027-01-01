// Contact Us for the website, and the same panel when Powder Day opens the old board slot.
// Love of Powder channels stay distinct from featured filmmaker Blaize Kelly.
import { h } from "../parts/dom.js";
import { symbol } from "../parts/symbols.js";
import { closeButton, firstHeading } from "../parts/sheet.js";

export const linkList = (content) => h("ul.links-list", { role: "list" }, Object.values(content.LINKS).map((l) => h("li", null,
  h("a.link-strip", { href: l.url, target: "_blank", rel: "noopener noreferrer" },
    h("span.link-name.lop-sign", null, l.label), h("span.link-handle", null, l.handle), h("span.link-note", null, l.note), symbol("out"), h("span.lop-sr", null, "(opens in a new tab)")))));

function channelGroup(title, note, keys, content) {
  return h("section.contact-card", null,
    h("h3", null, title),
    h("p", null, note),
    h("ul.contact-list", { role: "list" }, keys.filter((k) => content.LINKS[k]).map((k) => {
      const item = content.LINKS[k];
      return h("li", null, h("a", { href: item.url, target: "_blank", rel: "noopener noreferrer" },
        item.label, h("span", null, item.handle)));
    })));
}

export function boardPanel(ctx) {
  const { content } = ctx, view = { label: "Contact Us" }, C = content.CREDIT;
  view.el = h("div.contact", null,
    h("header.panel-top", null,
      firstHeading("h2", "lop-title", "Contact Us"),
      closeButton(() => view.close())),
    h("p.contact-lead", null, "Love of Powder is the powder culture brand. Blaize Kelly is the featured family filmmaker. Use the matching channels below."),
    h("div.contact-grid", null,
      channelGroup("Love of Powder", "Official brand channels for community films, snow stories, and tagged footage.", ["instagram", "facebook", "threads"], content),
      channelGroup("Blaize Kelly", "Featured filmmaker channels for original Hokkaido films.", ["youtube", "linktree"], content)),
    h("section.contact-card.contact-credit", { "aria-labelledby": "contact-credit" },
      h("h3", { id: "contact-credit" }, C.headline),
      h("ol.contact-rules", null, C.rules.map((r) => h("li", null, r))),
      h("p", null, "A credit reads: " + C.template.join(". ") + ".")),
    h("section.contact-card.contact-share", { "aria-labelledby": "contact-share" },
      h("h3", { id: "contact-share" }, "Share Footage"),
      h("p", null, "Skiers and filmmakers can tag @loveofpowder on Instagram, Facebook, or Threads, or send a note through those channels. Include the skier or rider, who filmed it, and where it was shot. Love of Powder only shares work with permission.")),
    h("p.sign-off", null, content.SIGN_OFF));
  return view;
}
