// Lodge Board: a local Town Square on the Love of Powder website.
// All visitor text is written with textContent. User strings never become markup.

import { createLocalForumStore } from "./community-store.js";

const FALLBACK_CATEGORIES = [
  { id: "all", label: "All Topics" },
  { id: "snow", label: "Today's Snow & Trip Reports" },
  { id: "notes", label: "Long-Form & Founder Notes" },
  { id: "creators", label: "Creator Drops & Filming" },
  { id: "gear", label: "Gear & Mountain Talk" },
  { id: "powderday", label: "Powder Day Runs" }
];

const SORTS = [
  { id: "featured", label: "Featured" },
  { id: "top", label: "Most Upvoted" },
  { id: "newest", label: "Newest" }
];

function el(tag, props, ...kids) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props || {})) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith("aria-") || key === "role") {
      node.setAttribute(key, String(value));
      continue;
    }
    if (key.startsWith("on") && typeof value === "function") {
      node.addEventListener(key.slice(2).toLowerCase(), value);
      continue;
    }
    if (key === "class") {
      node.className = value;
      continue;
    }
    if (key === "text") {
      node.textContent = String(value);
      continue;
    }
    if (key === "dataset") {
      for (const [dataKey, dataValue] of Object.entries(value)) node.dataset[dataKey] = String(dataValue);
      continue;
    }
    node.setAttribute(key, value === true ? "" : String(value));
  }
  for (const kid of kids) {
    if (kid === undefined || kid === null || kid === false) continue;
    if (Array.isArray(kid)) {
      for (const item of kid) if (item) node.append(item.nodeType ? item : document.createTextNode(String(item)));
    } else {
      node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
    }
  }
  return node;
}

function ensureCss() {
  if (typeof document === "undefined") return;
  if (document.querySelector('link[data-lop-community="1"]')) return;
  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = new URL("./community.css", import.meta.url).href;
  link.dataset.lopCommunity = "1";
  document.head.append(link);
}

function paragraphs(text) {
  const chunks = String(text || "").split(/\n{2,}/);
  return chunks.map((chunk) => el("p", { class: "lb-copy", text: chunk }));
}

function previewText(text) {
  const raw = String(text || "").trim();
  if (raw.length <= 280) return raw;
  return raw.slice(0, 277).trimEnd() + "...";
}

function whenLabel(iso) {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return "";
  const diff = Date.now() - t;
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return mins + " min ago";
  const hours = Math.round(mins / 60);
  if (hours < 24) return hours + " h ago";
  const days = Math.round(hours / 24);
  if (days < 14) return days + " d ago";
  return new Date(t).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
}

function categoryLabel(categories, id) {
  const found = categories.find((item) => item.id === id);
  return found ? found.label : id;
}

function profileOf(save) {
  try {
    const profile = save && typeof save.getProfile === "function" ? save.getProfile() : null;
    return {
      name: profile && profile.name ? String(profile.name) : "",
      handle: profile && profile.handle ? String(profile.handle) : ""
    };
  } catch (e) {
    return { name: "", handle: "" };
  }
}

function downloadJson(filename, text) {
  const blob = new Blob([text], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function mountCommunityForum(container, { content, save, store, onOpenPanel } = {}) {
  if (!container) throw new Error("Town Square needs a container.");
  ensureCss();

  const categories = Array.isArray(content && content.FORUM_CATEGORIES) && content.FORUM_CATEGORIES.length
    ? content.FORUM_CATEGORIES
    : FALLBACK_CATEGORIES;
  const starters = Array.isArray(content && content.FORUM_STARTER_THREADS) ? content.FORUM_STARTER_THREADS : [];
  const creditLine = content && content.CREDIT && content.CREDIT.headline
    ? content.CREDIT.headline
    : "The skier gets the credit. Always.";
  const board = store || createLocalForumStore({ starterThreads: starters });
  const profile = profileOf(save);

  const ui = {
    category: "all",
    query: "",
    sort: "featured",
    composerOpen: false,
    expandedId: null,
    status: "",
    statusKind: "info",
    draft: {
      category: "snow",
      title: "",
      author: profile.name,
      handle: profile.handle,
      location: "",
      credit: "",
      body: ""
    }
  };

  container.classList.add("lodge-board");
  container.replaceChildren();

  const statusEl = el("p", { class: "lb-status", role: "status", "aria-live": "polite" });
  const composerHost = el("div", { class: "lb-composer-host" });
  const tabsHost = el("div", { class: "lb-tabs", role: "tablist", "aria-label": "Town Square topics" });
  const toolsHost = el("div", { class: "lb-tools" });
  const feedHost = el("div", { class: "lb-feed", "aria-live": "polite" });
  const searchInput = el("input", {
    class: "lb-search",
    type: "search",
    placeholder: "Search the Lodge Board",
    "aria-label": "Search threads",
    autocomplete: "off"
  });
  const fileInput = el("input", {
    class: "lb-file",
    type: "file",
    accept: ".json,application/json",
    hidden: true
  });

  const setStatus = (message, kind = "info") => {
    ui.status = message || "";
    ui.statusKind = kind;
    statusEl.textContent = ui.status;
    statusEl.dataset.kind = ui.statusKind;
  };

  const countsFor = () => {
    const all = board.listThreads({ category: "all", query: ui.query, sort: "featured" });
    const counts = { all: all.length };
    for (const cat of categories) {
      if (cat.id === "all") continue;
      counts[cat.id] = all.filter((thread) => thread.category === cat.id).length;
    }
    return counts;
  };

  const renderTabs = () => {
    const counts = countsFor();
    tabsHost.replaceChildren();
    for (const cat of categories) {
      const pressed = ui.category === cat.id;
      tabsHost.append(el("button", {
        class: "lb-tab" + (pressed ? " is-on" : ""),
        type: "button",
        role: "tab",
        "aria-selected": pressed ? "true" : "false",
        onClick: () => {
          ui.category = cat.id;
          renderTabs();
          renderFeed();
        }
      },
        el("span", { class: "lb-tab-label", text: cat.label }),
        el("span", { class: "lb-tab-count", text: String(counts[cat.id] || 0) })
      ));
    }
  };

  const renderTools = () => {
    toolsHost.replaceChildren();
    const sortGroup = el("div", { class: "lb-sort", role: "group", "aria-label": "Sort threads" });
    for (const sort of SORTS) {
      const pressed = ui.sort === sort.id;
      sortGroup.append(el("button", {
        class: "lb-sort-btn" + (pressed ? " is-on" : ""),
        type: "button",
        "aria-pressed": pressed ? "true" : "false",
        text: sort.label,
        onClick: () => {
          ui.sort = sort.id;
          renderTools();
          renderFeed();
        }
      }));
    }
    toolsHost.append(sortGroup, searchInput);
  };

  const field = (label, control) => el("label", { class: "lb-field" },
    el("span", { class: "lb-label", text: label }),
    control
  );

  const renderComposer = () => {
    composerHost.replaceChildren();
    if (!ui.composerOpen) return;

    const topic = el("select", { class: "lb-input", name: "category", required: true });
    for (const cat of categories) {
      if (cat.id === "all") continue;
      const option = el("option", { value: cat.id, text: cat.label });
      if (ui.draft.category === cat.id) option.selected = true;
      topic.append(option);
    }
    const title = el("input", { class: "lb-input", name: "title", type: "text", required: true, maxlength: "160", value: ui.draft.title });
    const author = el("input", { class: "lb-input", name: "author", type: "text", maxlength: "48", value: ui.draft.author, placeholder: "Powder Skier" });
    const handle = el("input", { class: "lb-input", name: "handle", type: "text", maxlength: "36", value: ui.draft.handle, placeholder: "@handle" });
    const location = el("input", { class: "lb-input", name: "location", type: "text", maxlength: "60", value: ui.draft.location, placeholder: "Mountain or town" });
    const credit = el("input", {
      class: "lb-input",
      name: "credit",
      type: "text",
      maxlength: "80",
      value: ui.draft.credit,
      placeholder: "Skier / Filmed by (The skier gets the credit. Always.)"
    });
    const body = el("textarea", { class: "lb-input lb-body", name: "body", required: true, rows: "8", maxlength: "12000" });
    body.value = ui.draft.body;

    const remember = () => {
      ui.draft = {
        category: topic.value,
        title: title.value,
        author: author.value,
        handle: handle.value,
        location: location.value,
        credit: credit.value,
        body: body.value
      };
    };

    const form = el("form", {
      class: "lb-composer",
      onSubmit: (event) => {
        event.preventDefault();
        remember();
        try {
          const thread = board.createThread({
            category: ui.draft.category,
            title: ui.draft.title,
            body: ui.draft.body,
            author: ui.draft.author,
            handle: ui.draft.handle,
            location: ui.draft.location,
            credit: ui.draft.credit
          });
          ui.draft = { category: ui.draft.category, title: "", author: ui.draft.author, handle: ui.draft.handle, location: "", credit: "", body: "" };
          ui.composerOpen = false;
          ui.expandedId = thread.id;
          setStatus("Posted to the Town Square.", "ok");
          renderComposer();
          renderTabs();
          renderFeed();
        } catch (err) {
          setStatus(err && err.message ? err.message : "Could not post that thread.", "error");
        }
      }
    },
      el("h3", { class: "lb-composer-title", text: "Start a Thread" }),
      field("Topic", topic),
      field("Title", title),
      el("div", { class: "lb-row" }, field("Author / Name", author), field("@handle", handle)),
      el("div", { class: "lb-row" }, field("Mountain / Location", location), field("Credit line", credit)),
      field("Note", body),
      el("p", { class: "lb-hint", text: creditLine }),
      el("div", { class: "lb-actions" },
        el("button", { class: "lb-primary", type: "submit", text: "Post to Town Square" }),
        el("button", {
          class: "lb-ghost",
          type: "button",
          text: "Cancel",
          onClick: () => {
            remember();
            ui.composerOpen = false;
            renderComposer();
          }
        })
      )
    );
    composerHost.append(form);
    title.focus();
  };

  const replyForm = (thread) => {
    const author = el("input", { class: "lb-input", type: "text", maxlength: "48", value: profile.name, placeholder: "Powder Skier", "aria-label": "Reply author" });
    const handle = el("input", { class: "lb-input", type: "text", maxlength: "36", value: profile.handle, placeholder: "@handle", "aria-label": "Reply handle" });
    const body = el("textarea", { class: "lb-input lb-body", rows: "4", maxlength: "4000", placeholder: "Write a reply", "aria-label": "Reply body" });
    return el("form", {
      class: "lb-reply-form",
      onSubmit: (event) => {
        event.preventDefault();
        try {
          board.addReply(thread.id, { body: body.value, author: author.value, handle: handle.value });
          setStatus("Reply posted.", "ok");
        } catch (err) {
          setStatus(err && err.message ? err.message : "Could not post that reply.", "error");
        }
      }
    },
      el("h4", { class: "lb-reply-title", text: "Write a reply" }),
      el("div", { class: "lb-row" }, author, handle),
      body,
      el("button", { class: "lb-primary", type: "submit", text: "Post reply" })
    );
  };

  const renderThread = (thread) => {
    const expanded = ui.expandedId === thread.id;
    const upvoted = board.isUpvoted(thread.id);
    const replies = Array.isArray(thread.replies) ? thread.replies : [];
    const card = el("article", {
      class: "lb-card" + (thread.pinned ? " is-pinned" : "") + (thread.role === "Founder Note" ? " is-founder" : "") + (expanded ? " is-open" : ""),
      dataset: { thread: thread.id }
    });

    const vote = el("button", {
      class: "lb-vote" + (upvoted ? " is-on" : ""),
      type: "button",
      "aria-pressed": upvoted ? "true" : "false",
      "aria-label": (upvoted ? "Remove upvote from " : "Upvote ") + thread.title,
      onClick: (event) => {
        event.stopPropagation();
        board.toggleUpvote(thread.id);
      }
    },
      el("span", { class: "lb-vote-mark", text: "▲" }),
      el("span", { class: "lb-vote-count", text: String(thread.upvotes) })
    );

    const metaBits = [thread.author || "Powder Skier"];
    if (thread.handle) metaBits.push(thread.handle);
    if (thread.location) metaBits.push(thread.location);
    const date = whenLabel(thread.createdAt);
    if (date) metaBits.push(date);

    const badges = el("div", { class: "lb-badges" },
      el("span", { class: "lb-tag", text: categoryLabel(categories, thread.category) })
    );
    if (thread.role) {
      badges.append(el("span", {
        class: "lb-role" + (thread.role === "Founder Note" ? " is-founder" : ""),
        text: thread.role
      }));
    }
    if (thread.pinned) badges.append(el("span", { class: "lb-pin", text: "Pinned" }));

    const titleBtn = el("button", {
      class: "lb-title",
      type: "button",
      text: thread.title,
      onClick: () => {
        ui.expandedId = expanded ? null : thread.id;
        renderFeed();
      }
    });

    const bodyHost = el("div", { class: "lb-body-view" });
    if (expanded) bodyHost.append(...paragraphs(thread.body));
    else bodyHost.append(el("p", { class: "lb-copy lb-preview", text: previewText(thread.body) }));

    const foot = el("div", { class: "lb-card-foot" });
    if (thread.credit) foot.append(el("span", { class: "lb-credit", text: thread.credit }));
    foot.append(el("button", {
      class: "lb-replies-btn",
      type: "button",
      text: "Replies (" + replies.length + ")",
      "aria-expanded": expanded ? "true" : "false",
      onClick: () => {
        ui.expandedId = expanded ? null : thread.id;
        renderFeed();
      }
    }));

    const main = el("div", { class: "lb-card-main" },
      badges,
      titleBtn,
      el("p", { class: "lb-meta", text: metaBits.join(" · ") }),
      bodyHost,
      foot
    );

    if (expanded) {
      const replyList = el("div", { class: "lb-replies" });
      if (!replies.length) replyList.append(el("p", { class: "lb-empty-replies", text: "No replies yet. Be the first to add a mountain note." }));
      for (const reply of replies) {
        const bits = [reply.author || "Powder Skier"];
        if (reply.handle) bits.push(reply.handle);
        const replyDate = whenLabel(reply.createdAt);
        if (replyDate) bits.push(replyDate);
        replyList.append(el("article", { class: "lb-reply" },
          el("p", { class: "lb-meta", text: bits.join(" · ") }),
          ...paragraphs(reply.body)
        ));
      }
      main.append(replyList, replyForm(thread));
    }

    card.append(vote, main);
    return card;
  };

  const renderFeed = () => {
    const threads = board.listThreads({ category: ui.category, query: ui.query, sort: ui.sort });
    feedHost.replaceChildren();
    if (!threads.length) {
      feedHost.append(el("p", { class: "lb-empty", text: "No threads match this view yet. Start one, or clear the search." }));
      return;
    }
    for (const thread of threads) feedHost.append(renderThread(thread));
  };

  searchInput.addEventListener("input", () => {
    ui.query = searchInput.value;
    renderTabs();
    renderFeed();
  });

  fileInput.addEventListener("change", async () => {
    const file = fileInput.files && fileInput.files[0];
    fileInput.value = "";
    if (!file) return;
    if (file.size > 512 * 1024) {
      setStatus("That file is too large (512 KB max).", "error");
      return;
    }
    try {
      const text = await file.text();
      const result = board.importJSON(text);
      if (!result.ok) {
        setStatus(result.error || "Could not import that board.", "error");
        return;
      }
      setStatus("Imported " + result.addedThreads + " threads and " + result.addedReplies + " replies.", "ok");
    } catch (err) {
      setStatus("Could not read that file.", "error");
    }
  });

  const startBtn = el("button", {
    class: "lb-primary",
    type: "button",
    text: "+ Start a Thread",
    onClick: () => {
      ui.composerOpen = !ui.composerOpen;
      renderComposer();
    }
  });

  const header = el("header", { class: "lb-header" },
    el("div", { class: "lb-heading" },
      el("p", { class: "lb-kicker", text: "Community Town Square" }),
      el("h2", { class: "lb-title-main", id: "community-title", text: "The Lodge Board" }),
      el("p", {
        class: "lb-lead",
        text: "Pull up a chair for trip reports, longer Founder Notes from Marlene, creator drops, gear chat, and Powder Day runs. Share the mountain, and name the skier."
      }),
      el("p", {
        class: "lb-honest",
        text: "Posts and upvotes save in this browser right now. Export or import JSON anytime to back up or move your board."
      })
    ),
    startBtn
  );

  const footer = el("footer", { class: "lb-footer" },
    el("button", {
      class: "lb-ghost",
      type: "button",
      text: "Export Board JSON",
      onClick: () => {
        downloadJson("love-of-powder-town-square.json", board.exportJSON());
        setStatus("Board JSON downloaded.", "ok");
      }
    }),
    el("button", {
      class: "lb-ghost",
      type: "button",
      text: "Import Board JSON",
      onClick: () => fileInput.click()
    }),
    el("button", {
      class: "lb-text",
      type: "button",
      text: "Share Footage & Credit Rules",
      onClick: () => { if (typeof onOpenPanel === "function") onOpenPanel("board"); }
    }),
    fileInput
  );

  container.append(header, statusEl, composerHost, tabsHost, toolsHost, feedHost, footer);
  renderComposer();
  renderTabs();
  renderTools();
  renderFeed();

  const stop = board.onChange(() => {
    renderTabs();
    renderFeed();
  });

  return {
    store: board,
    destroy() {
      stop();
      container.replaceChildren();
      container.classList.remove("lodge-board");
    }
  };
}
