// Town Square storage adapter. Local browser storage now, same contract for a later shared backend.
// User text stays plain strings. The UI must render it with textContent, never as HTML.

export const STORAGE_KEY = "lop.townsquare.v1";
export const EXPORT_SCHEMA = "love-of-powder.town-square.v1";

const CATEGORIES = ["snow", "notes", "creators", "gear", "powderday"];
const SORTS = ["featured", "newest", "top"];
const LIMITS = {
  title: 160,
  body: 12000,
  reply: 4000,
  author: 48,
  handle: 36,
  location: 60,
  credit: 80,
  role: 40
};

const blankState = () => ({
  v: 1,
  threads: [],
  votes: {},
  repliesByStarter: {}
});

function clip(value, max) {
  return String(value == null ? "" : value).replace(/\u0000/g, "").trim().slice(0, max);
}

function plain(value, max) {
  return String(value == null ? "" : value).replace(/\u0000/g, "").slice(0, max);
}

function handleOf(value) {
  const raw = clip(value, LIMITS.handle).replace(/^@+/, "");
  return raw ? "@" + raw : "";
}

function nowIso() {
  return new Date().toISOString();
}

function makeId(prefix) {
  return prefix + "-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
}

function asTime(value) {
  const t = Date.parse(value);
  return Number.isFinite(t) ? t : 0;
}

function cloneReply(reply) {
  return {
    id: String(reply.id || ""),
    author: String(reply.author || "Powder Skier"),
    handle: String(reply.handle || ""),
    createdAt: String(reply.createdAt || ""),
    body: String(reply.body || "")
  };
}

function cloneThread(thread) {
  return {
    id: String(thread.id || ""),
    category: String(thread.category || ""),
    title: String(thread.title || ""),
    body: String(thread.body || ""),
    author: String(thread.author || "Powder Skier"),
    handle: String(thread.handle || ""),
    location: String(thread.location || ""),
    credit: String(thread.credit || ""),
    role: String(thread.role || ""),
    createdAt: String(thread.createdAt || ""),
    pinned: !!thread.pinned,
    upvotes: Number(thread.upvotes) || 0,
    starter: !!thread.starter,
    replies: Array.isArray(thread.replies) ? thread.replies.map(cloneReply) : []
  };
}

function sanitizeReply(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = clip(raw.id, 80);
  const body = clip(raw.body, LIMITS.reply);
  if (!id || !body) return null;
  return {
    id,
    author: clip(raw.author, LIMITS.author) || "Powder Skier",
    handle: handleOf(raw.handle),
    createdAt: clip(raw.createdAt, 40) || nowIso(),
    body
  };
}

function sanitizeCustomThread(raw) {
  if (!raw || typeof raw !== "object") return null;
  const id = clip(raw.id, 80);
  const title = clip(raw.title, LIMITS.title);
  const body = clip(plain(raw.body, LIMITS.body), LIMITS.body);
  const category = CATEGORIES.includes(raw.category) ? raw.category : "";
  if (!id || !title || !body || !category) return null;
  if (id.startsWith("starter-")) return null;
  const replies = Array.isArray(raw.replies) ? raw.replies.map(sanitizeReply).filter(Boolean) : [];
  return {
    id,
    category,
    title,
    body,
    author: clip(raw.author, LIMITS.author) || "Powder Skier",
    handle: handleOf(raw.handle),
    location: clip(raw.location, LIMITS.location),
    credit: clip(raw.credit, LIMITS.credit),
    role: clip(raw.role, LIMITS.role),
    createdAt: clip(raw.createdAt, 40) || nowIso(),
    pinned: false,
    upvotes: Math.max(0, Math.round(Number(raw.upvotes) || 0)),
    starter: false,
    replies
  };
}

const UNSAFE_KEYS = new Set(["__proto__", "constructor", "prototype"]);

function sanitizeVotes(raw) {
  const votes = {};
  if (Array.isArray(raw)) {
    for (const id of raw) {
      const key = clip(id, 80);
      if (key && !UNSAFE_KEYS.has(key)) votes[key] = true;
    }
    return votes;
  }
  if (!raw || typeof raw !== "object") return votes;
  for (const [id, on] of Object.entries(raw)) {
    const key = clip(id, 80);
    if (key && !UNSAFE_KEYS.has(key) && on) votes[key] = true;
  }
  return votes;
}

function sanitizeRepliesByStarter(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  for (const [id, list] of Object.entries(raw)) {
    const key = clip(id, 80);
    if (!key || UNSAFE_KEYS.has(key) || !Array.isArray(list)) continue;
    const replies = list.map(sanitizeReply).filter(Boolean);
    if (replies.length) out[key] = replies;
  }
  return out;
}

function parseStored(raw) {
  const state = blankState();
  if (!raw) return state;
  try {
    const got = JSON.parse(raw);
    if (!got || typeof got !== "object") return state;
    state.threads = Array.isArray(got.threads) ? got.threads.map(sanitizeCustomThread).filter(Boolean) : [];
    state.votes = sanitizeVotes(got.votes);
    state.repliesByStarter = sanitizeRepliesByStarter(got.repliesByStarter);
    return state;
  } catch (e) {
    return state;
  }
}

function resolveStorage(storage) {
  if (storage === null) return { store: null, memory: null };
  if (storage !== undefined) return { store: storage, memory: null };
  try {
    const store = globalThis.localStorage;
    store.getItem(STORAGE_KEY);
    return { store, memory: null };
  } catch (e) {
    return { store: null, memory: null };
  }
}

function haystack(thread) {
  const bits = [
    thread.title, thread.body, thread.author, thread.handle,
    thread.location, thread.credit, thread.role, thread.category
  ];
  for (const reply of thread.replies) {
    bits.push(reply.author, reply.handle, reply.body);
  }
  return bits.join("\n").toLowerCase();
}

function compareFeatured(a, b) {
  if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
  return asTime(b.createdAt) - asTime(a.createdAt);
}

function compareNewest(a, b) {
  return asTime(b.createdAt) - asTime(a.createdAt);
}

function compareTop(a, b) {
  if (b.upvotes !== a.upvotes) return b.upvotes - a.upvotes;
  return compareNewest(a, b);
}

export function createLocalForumStore({ storage, starterThreads } = {}) {
  const resolved = resolveStorage(storage);
  let store = resolved.store;
  let memory = resolved.memory;
  const starters = Array.isArray(starterThreads) ? starterThreads.map(cloneThread) : [];
  const starterIds = new Set(starters.map((thread) => thread.id));
  const listeners = new Set();

  const read = () => {
    if (memory) return parseStored(memory);
    if (!store) return blankState();
    try {
      return parseStored(store.getItem(STORAGE_KEY));
    } catch (e) {
      return blankState();
    }
  };

  let state = read();

  const persist = (what) => {
    const payload = JSON.stringify({
      v: 1,
      threads: state.threads,
      votes: state.votes,
      repliesByStarter: state.repliesByStarter
    });
    memory = payload;
    try {
      if (store) store.setItem(STORAGE_KEY, payload);
    } catch (e) {
      store = null;
    }
    for (const fn of [...listeners]) {
      try { fn(what); } catch (err) { console.error(err); }
    }
  };

  const starterById = (id) => starters.find((thread) => thread.id === id) || null;
  const customById = (id) => state.threads.find((thread) => thread.id === id) || null;

  const mergedStarter = (starter) => {
    const extra = state.repliesByStarter[starter.id] || [];
    const seen = new Set();
    const replies = [];
    for (const reply of [...starter.replies, ...extra]) {
      if (!reply.id || seen.has(reply.id)) continue;
      seen.add(reply.id);
      replies.push(cloneReply(reply));
    }
    const voted = !!state.votes[starter.id];
    return {
      ...cloneThread(starter),
      starter: true,
      upvotes: (Number(starter.upvotes) || 0) + (voted ? 1 : 0),
      replies
    };
  };

  const mergedCustom = (thread) => {
    const voted = !!state.votes[thread.id];
    const base = Math.max(0, Number(thread.upvotes) || 0);
    return {
      ...cloneThread(thread),
      starter: false,
      upvotes: base + (voted ? 1 : 0)
    };
  };

  const allThreads = () => [
    ...starters.map(mergedStarter),
    ...state.threads.map(mergedCustom)
  ];

  const findMerged = (id) => {
    const starter = starterById(id);
    if (starter) return mergedStarter(starter);
    const custom = customById(id);
    return custom ? mergedCustom(custom) : null;
  };

  const adapter = {
    adapterType: "local-storage",

    listThreads({ category = "all", query = "", sort = "featured" } = {}) {
      const cat = category === "all" || CATEGORIES.includes(category) ? category : "all";
      const needle = clip(query, 80).toLowerCase();
      const order = SORTS.includes(sort) ? sort : "featured";
      let list = allThreads();
      if (cat !== "all") list = list.filter((thread) => thread.category === cat);
      if (needle) list = list.filter((thread) => haystack(thread).includes(needle));
      const cmp = order === "newest" ? compareNewest : order === "top" ? compareTop : compareFeatured;
      return list.sort(cmp).map(cloneThread);
    },

    getThread(id) {
      const thread = findMerged(String(id || ""));
      return thread ? cloneThread(thread) : null;
    },

    createThread({ category, title, body, author, handle, location, credit, role } = {}) {
      const cleanTitle = clip(title, LIMITS.title);
      const cleanBody = clip(plain(body, LIMITS.body), LIMITS.body);
      const cleanCategory = CATEGORIES.includes(category) ? category : "";
      if (!cleanTitle) throw new Error("Add a title before posting.");
      if (!cleanBody) throw new Error("Write a note before posting.");
      if (!cleanCategory) throw new Error("Choose a topic before posting.");
      const thread = {
        id: makeId("thread"),
        category: cleanCategory,
        title: cleanTitle,
        body: cleanBody,
        author: clip(author, LIMITS.author) || "Powder Skier",
        handle: handleOf(handle),
        location: clip(location, LIMITS.location),
        credit: clip(credit, LIMITS.credit),
        role: clip(role, LIMITS.role),
        createdAt: nowIso(),
        pinned: false,
        upvotes: 0,
        starter: false,
        replies: []
      };
      state.threads.push(thread);
      persist("create");
      return cloneThread(mergedCustom(thread));
    },

    addReply(threadId, { body, author, handle } = {}) {
      const id = String(threadId || "");
      const cleanBody = clip(plain(body, LIMITS.reply), LIMITS.reply);
      if (!cleanBody) throw new Error("Write a reply before posting.");
      const starter = starterById(id);
      const custom = customById(id);
      if (!starter && !custom) throw new Error("That thread is no longer on the board.");
      const reply = {
        id: makeId("reply"),
        author: clip(author, LIMITS.author) || "Powder Skier",
        handle: handleOf(handle),
        createdAt: nowIso(),
        body: cleanBody
      };
      if (starter) {
        const list = state.repliesByStarter[id] ? state.repliesByStarter[id].slice() : [];
        list.push(reply);
        state.repliesByStarter[id] = list;
      } else {
        custom.replies = custom.replies.concat(reply);
      }
      persist("reply");
      return cloneReply(reply);
    },

    toggleUpvote(threadId) {
      const id = String(threadId || "");
      const thread = findMerged(id);
      if (!thread) return { upvoted: false, count: 0 };
      const next = !state.votes[id];
      if (next) state.votes[id] = true;
      else delete state.votes[id];
      persist("vote");
      const updated = findMerged(id);
      return { upvoted: next, count: updated ? updated.upvotes : 0 };
    },

    isUpvoted(threadId) {
      return !!state.votes[String(threadId || "")];
    },

    exportJSON() {
      return JSON.stringify({
        schema: EXPORT_SCHEMA,
        exportedAt: nowIso(),
        threads: state.threads.map(cloneThread),
        votes: { ...state.votes },
        repliesByStarter: sanitizeRepliesByStarter(state.repliesByStarter)
      }, null, 2);
    },

    importJSON(jsonText) {
      let got;
      try {
        got = JSON.parse(String(jsonText || ""));
      } catch (e) {
        return { ok: false, error: "That file is not valid JSON." };
      }
      if (!got || typeof got !== "object" || Array.isArray(got)) {
        return { ok: false, error: "That file is not a Town Square board export." };
      }
      if (got.schema !== EXPORT_SCHEMA) {
        return { ok: false, error: "That file uses an unknown Town Square schema." };
      }
      if (!Array.isArray(got.threads) || !got.votes || typeof got.votes !== "object" || !got.repliesByStarter || typeof got.repliesByStarter !== "object" || Array.isArray(got.repliesByStarter)) {
        return { ok: false, error: "That board export is missing threads, votes or replies." };
      }

      const incomingThreads = got.threads.map(sanitizeCustomThread).filter(Boolean);
      const incomingReplies = sanitizeRepliesByStarter(got.repliesByStarter);
      const incomingVotes = sanitizeVotes(got.votes);
      let addedThreads = 0;
      let addedReplies = 0;
      const knownIds = new Set([...starterIds, ...state.threads.map((thread) => thread.id)]);

      for (const thread of incomingThreads) {
        if (knownIds.has(thread.id)) {
          const existing = customById(thread.id);
          if (!existing) continue;
          const seen = new Set(existing.replies.map((reply) => reply.id));
          for (const reply of thread.replies) {
            if (seen.has(reply.id)) continue;
            existing.replies.push(reply);
            seen.add(reply.id);
            addedReplies += 1;
          }
          continue;
        }
        state.threads.push(thread);
        knownIds.add(thread.id);
        addedThreads += 1;
        addedReplies += thread.replies.length;
      }

      for (const [starterId, replies] of Object.entries(incomingReplies)) {
        if (!starterIds.has(starterId)) continue;
        const starter = starterById(starterId);
        const seen = new Set([
          ...(starter ? starter.replies.map((reply) => reply.id) : []),
          ...((state.repliesByStarter[starterId] || []).map((reply) => reply.id))
        ]);
        const list = state.repliesByStarter[starterId] ? state.repliesByStarter[starterId].slice() : [];
        for (const reply of replies) {
          if (seen.has(reply.id)) continue;
          list.push(reply);
          seen.add(reply.id);
          addedReplies += 1;
        }
        if (list.length) state.repliesByStarter[starterId] = list;
      }

      for (const id of Object.keys(incomingVotes)) {
        if (starterIds.has(id) || customById(id)) state.votes[id] = true;
      }

      persist("import");
      return { ok: true, addedThreads, addedReplies };
    },

    onChange(fn) {
      if (typeof fn !== "function") return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
  };

  return adapter;
}
